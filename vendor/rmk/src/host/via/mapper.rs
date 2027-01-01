use super::{VialService, from_via_keycode as decode, to_via_keycode as encode, vial};
use rmk_types::action::KeyAction;
use rmk_types::morse::{DOUBLE_TAP, HOLD, HOLD_AFTER_TAP, MorseMode, TAP};
fn word(b: &[u8], p: usize) -> u16 {
    u16::from_le_bytes([b[p], b[p + 1]])
}
fn valid(k: u16) -> bool {
    !matches!(k,0x4800..=0x4fff|0x5100..=0x51ff|0x5720..=0x57ff|0x7c03)
        && (!matches!(k,0x5200..=0x529f|0x52e0..=0x52ff) || k & 31 < 8)
        && encode(decode(k)) == k
}
impl VialService<'_> {
    pub(crate) fn capture(&self, b: &mut [u8; 2640]) {
        b.fill(0);
        for i in 0..440 {
            let k = self
                .ctx
                .get_action((i / 55) as u8, (i % 55 / 11) as u8, (i % 11) as u8);
            b[2 * i..2 * i + 2].copy_from_slice(&encode(k).to_be_bytes());
        }
        self.mapper_extra((&mut b[880..]).try_into().unwrap());
    }
    // Run all checks before the first mutation. Only named fields can be staged.
    pub(crate) async fn commit_mapper(&self, old: &[u8; 2640], new: &[u8; 2640]) -> bool {
        let mut now = [0u8; 2640];
        self.capture(&mut now);
        if &now != old {
            return false;
        }
        let ctx = &self.ctx;
        let a = &old[880..];
        let b = &new[880..];
        let changed = |i: usize, n: usize| a[i..i + n] != b[i..i + n];
        let t = |i: usize| word(b, 48 + 2 * i);
        let key = |i: usize| word(new, 2 * i).swap_bytes();
        for i in 0..440 {
            if key(i) != word(old, 2 * i).swap_bytes() && !valid(key(i)) {
                return false;
            }
        }
        for p in (16..48).step_by(2) {
            if changed(p, 2) && !valid(word(b, p)) {
                return false;
            }
        }
        if t(1) > 8191 || t(7) > 8191 || t(5) > 1 || t(6) > 1 || t(8) > 1 || t(5) + t(6) > 1 {
            return false;
        }
        if changed(80, 512) && b[80..592].iter().filter(|&&x| x == 0).count() < 32 {
            return false;
        }
        for i in 0..32 {
            let p = 600 + i * 10;
            if changed(p, 10) {
                let Some(mut m) = ctx.get_morse(i as u8).map(|x| x.clone()) else {
                    return false;
                };
                if word(b, p + 8) > 8191 {
                    return false;
                }
                for (j, k) in [TAP, HOLD, DOUBLE_TAP, HOLD_AFTER_TAP]
                    .into_iter()
                    .enumerate()
                {
                    let n = word(b, p + j * 2);
                    let action = decode(n).to_action();
                    if !valid(n)
                        || (n != 0 && encode(KeyAction::Single(action)) != n)
                        || m.put(k, action).is_err()
                    {
                        return false;
                    }
                }
            }
            let p = 920 + i * 10;
            if changed(p, 10) {
                let row = &b[p..p + 10];
                if ctx.get_fork(i as u8).is_none()
                    || !valid(word(row, 0))
                    || !valid(word(row, 2))
                    || vial::fork_to_vial_key_override(&vial::vial_key_override_to_fork(row)) != row
                {
                    return false;
                }
            }
        }
        for i in 0..8 {
            let p = 1240 + i * 10;
            if !changed(p, 10) {
                continue;
            }
            if !ctx.with_combos(|c| {
                i < c.len() && c[i].as_ref().is_none_or(|x| x.config.layer.is_none())
            }) {
                return false;
            }
            let mut empty = false;
            for j in 0..5 {
                let n = word(b, p + j * 2);
                if !valid(n) || (j < 4 && empty && n != 0) {
                    return false;
                }
                if j < 4 && decode(n).is_empty() {
                    if n != 0 {
                        return false;
                    }
                    empty = true;
                }
            }
            if (word(b, p) == 0) != (word(b, p + 8) == 0) {
                return false;
            }
        }
        if changed(8, 4) {
            ctx.set_layout_options(u32::from_le_bytes(b[8..12].try_into().unwrap()))
                .await;
        }
        for p in (16..48).step_by(2) {
            if changed(p, 2) {
                ctx.set_encoder_direction(((p - 16) / 4) as u8, 0, p % 4 == 2, decode(word(b, p)))
                    .await;
            }
        }
        if changed(48, 2) {
            ctx.set_combo_timeout(t(0)).await;
        }
        if changed(52, 2) {
            ctx.set_one_shot_timeout(t(2)).await;
        }
        if changed(54, 2) {
            ctx.set_tap_interval(t(3)).await;
        }
        if changed(56, 2) {
            ctx.set_tap_capslock_interval(t(4)).await;
        }
        if changed(66, 2) {
            ctx.set_morse_prior_idle_time(t(9)).await;
        }
        if changed(50, 2) || changed(58, 8) {
            let mut profile = ctx.morse_default_profile();
            if changed(50, 2) {
                profile = profile.with_hold_timeout_ms(Some(t(1)));
            }
            if changed(58, 4) {
                profile = profile.with_mode(Some(if t(5) == 1 {
                    MorseMode::PermissiveHold
                } else if t(6) == 1 {
                    MorseMode::HoldOnOtherPress
                } else {
                    MorseMode::Normal
                }));
            }
            if changed(62, 2) {
                profile = profile.with_quick_tap_timeout_ms(Some(t(7)));
            }
            if changed(64, 2) {
                profile = profile.with_unilateral_tap(Some(t(8) == 1));
            }
            ctx.set_morse_default_profile(profile).await;
        }
        if changed(80, 512) {
            ctx.write_macro_buffer(0, &b[80..592]).await;
        }
        for i in 0..32 {
            let p = 600 + i * 10;
            if changed(p, 10) {
                ctx.update_morse(i as u8, |m| {
                    for (j, k) in [TAP, HOLD, DOUBLE_TAP, HOLD_AFTER_TAP]
                        .into_iter()
                        .enumerate()
                    {
                        let _ = m.put(k, decode(word(b, p + j * 2)).to_action());
                    }
                    if changed(p + 8, 2) {
                        m.profile.set_hold_timeout_ms(word(b, p + 8));
                        m.profile.set_gap_timeout_ms(word(b, p + 8));
                    }
                })
                .await;
            }
            let p = 920 + i * 10;
            if changed(p, 10)
                && !ctx
                    .set_fork(i as u8, vial::vial_key_override_to_fork(&b[p..p + 10]))
                    .await
            {
                return false;
            }
        }
        for i in 0..8 {
            let p = 1240 + i * 10;
            if !changed(p, 10) {
                continue;
            }
            let mut actions = heapless::Vec::new();
            for j in 0..4 {
                let n = word(b, p + j * 2);
                if n != 0 {
                    let _ = actions.push(decode(n));
                }
            }
            if !ctx
                .set_combo(
                    i as u8,
                    rmk_types::combo::Combo {
                        actions,
                        output: decode(word(b, p + 8)),
                        layer: None,
                    },
                )
                .await
            {
                return false;
            }
        }
        for i in 0..440 {
            if key(i) != word(old, 2 * i).swap_bytes() {
                ctx.set_action(
                    (i / 55) as u8,
                    (i % 55 / 11) as u8,
                    (i % 11) as u8,
                    decode(key(i)),
                )
                .await;
            }
        }
        true
    }
}
