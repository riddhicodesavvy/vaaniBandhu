"""Future offline checks only; not run during implementation, no model load."""
import asyncio
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from pydantic import ValidationError
from service import Synthesis, Runtime, authenticate


class ServiceBoundaries(unittest.TestCase):
    def test_private_authentication(self):
        with tempfile.TemporaryDirectory() as directory:
            key = Path(directory) / "key"
            key.write_text("fictional-token-for-offline-unit-checks-only")
            with patch.dict(os.environ, {"INDIC_PARLER_AUTH_TOKEN_FILE": str(key)}):
                authenticate("Bearer " + key.read_text())
                with self.assertRaises(HTTPException):
                    authenticate("Bearer incorrect")

    def test_language_and_body_schema(self):
        for locale in ("en", "hi", "bn", "ta"):
            self.assertEqual(Synthesis(text="Fictional text", locale=locale).locale, locale)
        with self.assertRaises(ValidationError):
            Synthesis(text="Fictional text", locale="unknown")
        with self.assertRaises(ValidationError):
            Synthesis(text="Fictional text", locale="en", api_key="must-not-be-accepted")

    def test_queue_admission_is_bounded_without_loading_a_model(self):
        with patch.dict(os.environ, {"INDIC_PARLER_QUEUE_SIZE": "1"}):
            runtime = Runtime()
            self.assertIsNone(runtime.model)
            runtime.queue.put_nowait(object())
            with self.assertRaises(asyncio.QueueFull):
                runtime.queue.put_nowait(object())


if __name__ == "__main__":
    unittest.main()
