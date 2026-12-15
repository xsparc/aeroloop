"""The real Python/native bridge must recover without stale integral effort."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from aeroloop.controller import RateController
from aeroloop.contracts import ValidationError


class ControllerRecoveryTests(unittest.TestCase):
    def prime(self, controller):
        for _ in range(200):
            controller.step((0, 0, 0), (.5, 0, 0), (0, 0, 0), .005)
        self.assertAlmostEqual(controller.step((0, 0, 0), (0, 0, 0), (0, 0, 0), .005)[0], .05)

    def test_every_rejected_sample_clears_state_before_recovery(self):
        invalid = [
            {"rate": (float("nan"), 0, 0)}, {"rate": (0, 0)},
            {"setpoint": (0, float("inf"), 0)}, {"acceleration": "bad"},
            {"rate": (10**1000, 0, 0)}, {"dt": float("nan")},
            {"dt": .021}, {"dt": True}, {"dt": "bad"},
            {"armed": 2}, {"armed": "yes"}, {"saturation": None},
            {"saturation": (4, 0, 0)}, {"saturation": (True, 0, 0)},
        ]
        with RateController() as controller:
            for changes in invalid:
                with self.subTest(field=next(iter(changes))):
                    self.prime(controller)
                    args = dict(rate=(0, 0, 0), setpoint=(0, 0, 0), acceleration=(0, 0, 0), dt=.005)
                    args.update(changes)
                    with self.assertRaises(ValidationError):
                        controller.step(**args)
                    self.assertEqual(controller.step((0, 0, 0), (0, 0, 0), (0, 0, 0), .005), (0, 0, 0))

    def test_reset_is_per_controller_and_closed_use_is_rejected(self):
        with RateController() as first, RateController() as second:
            self.prime(first)
            self.prime(second)
            first.reset()
            first.reset()
            self.assertEqual(first.step((0, 0, 0), (0, 0, 0), (0, 0, 0), .005), (0, 0, 0))
            self.assertAlmostEqual(second.step((0, 0, 0), (0, 0, 0), (0, 0, 0), .005)[0], .05)
        first.close()
        with self.assertRaises(ValidationError):
            first.reset()

    def test_rejections_only_clear_the_affected_native_handle(self):
        zero = (0, 0, 0)
        with RateController() as first, RateController() as second:
            self.prime(first)
            self.prime(second)
            for bad_dt in (float("nan"), .021):
                with self.assertRaises(ValidationError):
                    first.step(zero, zero, zero, bad_dt)
            self.assertEqual(first.step(zero, zero, zero, .005), zero)
            self.assertAlmostEqual(second.step(zero, zero, zero, .005)[0], .05)
            self.prime(first)
