import json
from pathlib import Path
import tomllib
import unittest

from scripts.import_vial_defaults import render

ROOT = Path(__file__).resolve().parents[1]


class PersonalImport(unittest.TestCase):
    def setUp(self):
        self.template = (ROOT / "keyboard.toml").read_text()
        self.file = json.loads((ROOT / "config/261109_robaish.vil").read_text())
        f = self.file
        f.update(layout_options=0, via_protocol=9, vial_protocol=6)
        f["settings"]["25"] = 0
        for layer in f["layout"]:
            for row in layer:
                row[:] = ["KC_NO" if k == -1 else k for k in row]
        f["layout"][3][2][3] = "KC_F6"
        f["layout"][7][4][7] = "KC_KP_DOT"
        f["layout"][0][0][5] = "KC_W"
        f["combo"] = [["KC_A","KC_B","KC_NO","KC_NO","KC_C"]]+[["KC_NO"]*5]*7
        f["key_override"] = [dict(trigger="KC_A",replacement="KC_B",layers=65535,
            trigger_mods=1,negative_mod_mask=0,suppressed_mods=0,options=135)]

    def test_preserve_virtual_slots_overrides_and_combos(self):
        cfg = tomllib.loads(render(self.file, self.template, personal=True))
        layers = cfg["keymap"]["layer"]
        self.assertEqual(layers[0]["keys"].split()[-1], "W")
        self.assertEqual(layers[7]["keys"].split()[-5], "KpDot")
        self.assertEqual(layers[3]["keys"].split()[25], "F6")
        self.assertEqual(cfg["behavior"]["fork"]["forks"][0]["trigger"], "A")
        self.assertEqual(cfg["behavior"]["combo"]["combos"][0]["output"], "C")

    def test_reject_unrepresentable_settings(self):
        self.file["key_override"][0]["options"] = 0
        with self.assertRaises(ValueError):
            render(self.file, self.template, personal=True)
