"""Unit & integration tests for dataset validation and Python ML pipeline."""
import os
import sys
import tempfile
import unittest

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.data.validate_dataset import validate_csv
from backend.ml.predict_delay import predict_single
from backend.ml.train_model import CLASSES, train_and_evaluate


class TestDatasetAndML(unittest.TestCase):
    CSV_PATH = os.path.join(PROJECT_ROOT, "backend", "data", "airline_flights.csv")

    def test_dataset_valid(self):
        summary = validate_csv(self.CSV_PATH)
        self.assertGreaterEqual(summary["valid_rows"], 5200)
        self.assertEqual(summary["duplicates_removed"], 0)
        self.assertEqual(summary["missing_rows_removed"], 0)
        self.assertEqual(summary["airlines"], 8)
        self.assertEqual(summary["airports"], 12)

    def test_train_and_predict(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            metrics = train_and_evaluate(self.CSV_PATH, tmpdir, test_size=0.2, seed=42)
            self.assertGreater(metrics["accuracy"], 0.4)
            self.assertEqual(metrics["classes"], CLASSES)
            self.assertEqual(sum(metrics["support"]), metrics["test_rows"])
            self.assertTrue(os.path.exists(os.path.join(tmpdir, "model.pkl")))
            self.assertTrue(os.path.exists(os.path.join(tmpdir, "metrics.json")))
            self.assertTrue(os.path.exists(os.path.join(tmpdir, "feature_importance.json")))

            res = predict_single(
                airline="SkyJet Airways",
                source="JFK",
                dest="LAX",
                time_str="19:30",
                month=1,
                distance=2475,
                model_path=os.path.join(tmpdir, "model.pkl"),
            )
            self.assertIn(res["predicted"], CLASSES)
            self.assertAlmostEqual(sum(res["probabilities"].values()), 1.0, places=5)


if __name__ == "__main__":
    unittest.main()
