//! Preserve pre-Legacy secure-connection bond bytes. Only bonds needing the
//! added Legacy fields use the explicitly marked extended representation.
use super::*;
use serde::{Deserialize, Serialize};

const EXTENDED_PROFILE: u8 = 255;

#[derive(Serialize, Deserialize)]
struct ScBond {
    ltk: LongTermKey,
    identity: Identity,
    is_bonded: bool,
    security_level: SecurityLevel,
}

impl Serialize for ProfileInfo {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        if self.info.ediv == 0 && self.info.rand == [0; 8] && self.info.encryption_key_len == 16 {
            let bond = ScBond {
                ltk: self.info.ltk.clone(),
                identity: self.info.identity.clone(),
                is_bonded: self.info.is_bonded,
                security_level: self.info.security_level,
            };
            // Exact old field order; SC bonds remain readable by the old FW.
            (self.slot_num, self.removed, bond, &self.cccd_table).serialize(serializer)
        } else {
            (
                EXTENDED_PROFILE,
                self.slot_num,
                self.removed,
                &self.info,
                &self.cccd_table,
            )
                .serialize(serializer)
        }
    }
}

impl<'de> Deserialize<'de> for ProfileInfo {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        struct Visitor;
        impl<'de> serde::de::Visitor<'de> for Visitor {
            type Value = ProfileInfo;
            fn expecting(&self, f: &mut core::fmt::Formatter) -> core::fmt::Result {
                f.write_str("an old SC profile or a marked extended BLE profile")
            }
            fn visit_seq<A: serde::de::SeqAccess<'de>>(
                self,
                mut seq: A,
            ) -> Result<Self::Value, A::Error> {
                fn field<'de, A: serde::de::SeqAccess<'de>, T: Deserialize<'de>>(
                    seq: &mut A,
                ) -> Result<T, A::Error> {
                    seq.next_element()?
                        .ok_or_else(|| serde::de::Error::custom("truncated BLE profile"))
                }
                let first: u8 = field(&mut seq)?;
                let (slot_num, removed, info) = if first == EXTENDED_PROFILE {
                    (field(&mut seq)?, field(&mut seq)?, field(&mut seq)?)
                } else {
                    let removed = field(&mut seq)?;
                    let old: ScBond = field(&mut seq)?;
                    (
                        first,
                        removed,
                        BondInformation::new(
                            old.identity,
                            old.ltk,
                            old.security_level,
                            old.is_bonded,
                        ),
                    )
                };
                let cccd_table = field(&mut seq)?;
                Ok(ProfileInfo {
                    slot_num,
                    removed,
                    info,
                    cccd_table,
                })
            }
        }
        // Postcard tuples have no encoded length. The visitor consumes four
        // old fields or five extended fields; malformed inputs still fail.
        deserializer.deserialize_tuple(5, Visitor)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Serialize, Deserialize)]
    struct OldProfile {
        slot_num: u8,
        removed: bool,
        info: ScBond,
        cccd_table: heapless::Vec<u8, CCCD_TABLE_SIZE>,
    }

    #[test]
    fn win81_profile_old_sc_bytes_survive_and_remain_backward_readable() {
        let old = OldProfile {
            slot_num: 2,
            removed: false,
            info: ScBond {
                ltk: LongTermKey(0x1234),
                identity: Identity {
                    addr: Address::default(),
                    irk: None,
                },
                is_bonded: true,
                security_level: SecurityLevel::NoEncryption,
            },
            cccd_table: heapless::Vec::from_slice(&[1, 3, 5, 7]).unwrap(),
        };
        let mut buffer = [0; 512];
        let bytes = postcard::to_slice(&old, &mut buffer).unwrap();
        // Direct new trouble-host layout cannot consume this pre-feature bond.
        #[derive(Deserialize)]
        #[allow(dead_code)]
        struct UnadaptedProfile {
            slot_num: u8,
            removed: bool,
            info: BondInformation,
            cccd_table: heapless::Vec<u8, CCCD_TABLE_SIZE>,
        }
        assert!(postcard::from_bytes::<UnadaptedProfile>(bytes).is_err());
        let (profile, rest) = postcard::take_from_bytes::<ProfileInfo>(bytes).unwrap();
        assert!(rest.is_empty());
        assert_eq!(profile.slot_num, 2);
        assert_eq!(profile.info.ltk, old.info.ltk);
        assert_eq!(profile.info.ediv, 0);
        assert_eq!(profile.info.rand, [0; 8]);
        assert_eq!(profile.info.encryption_key_len, 16);
        assert_eq!(profile.cccd_table, old.cccd_table);
        let mut output = [0; 512];
        let encoded = postcard::to_slice(&profile, &mut output).unwrap();
        assert_eq!(encoded, bytes);
        let restored: OldProfile = postcard::from_bytes(encoded).unwrap();
        assert_eq!(restored.info.ltk, old.info.ltk);
        for end in 0..bytes.len() {
            assert!(postcard::from_bytes::<ProfileInfo>(&bytes[..end]).is_err());
        }
    }

    #[test]
    fn win81_profile_legacy_fields_survive_roundtrip_and_truncation_is_rejected() {
        let mut profile = ProfileInfo::default();
        profile.slot_num = 4;
        profile.info.ediv = 0x1234;
        profile.info.rand = [0x5a; 8];
        profile.info.encryption_key_len = 16;
        profile.cccd_table = heapless::Vec::from_slice(&[9, 8]).unwrap();
        let mut buffer = [0; 512];
        let bytes = postcard::to_slice(&profile, &mut buffer).unwrap();
        assert_eq!(bytes[0], EXTENDED_PROFILE);
        let (restored, rest) = postcard::take_from_bytes::<ProfileInfo>(bytes).unwrap();
        assert!(rest.is_empty());
        assert_eq!(restored.slot_num, profile.slot_num);
        assert_eq!(restored.info, profile.info);
        assert_eq!(restored.cccd_table, profile.cccd_table);
        for end in 0..bytes.len() {
            assert!(postcard::from_bytes::<ProfileInfo>(&bytes[..end]).is_err());
        }
    }
}
