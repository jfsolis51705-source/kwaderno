"""Trial plugin: strict answer / tool-call schemas with Pydantic v2."""
from __future__ import annotations

import re

from kelson_brain.core.plugin_api import ValidatorPlugin

_BAD = re.compile(r"(?i)\b(as an ai|i am an ai|language model|claude|chatgpt|gemini|openai|anthropic)\b")


class PydanticValidator(ValidatorPlugin):
    name = "pydantic-v2"

    def __init__(self):
        self._A = self._T = None

    def available(self) -> tuple[bool, str]:
        try:
            from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictStr, field_validator  # noqa: PLC0415
        except Exception as e:
            return False, f"pydantic not installed ({type(e).__name__})"

        class Answer(BaseModel):
            model_config = ConfigDict(extra="ignore")
            text: StrictStr = Field(min_length=1, max_length=600)
            intent: StrictStr
            confidence: StrictFloat | int = Field(ge=0, le=1)

            @field_validator("text")
            @classmethod
            def no_outside_ai(cls, v):
                if not v.strip():
                    raise ValueError("empty answer")
                if _BAD.search(v):
                    raise ValueError("names an outside AI or brand (KELSON AI only)")
                return v

        class ToolCall(BaseModel):
            tool: StrictStr
            args: dict

        self._A, self._T = Answer, ToolCall
        return True, "pydantic"

    def check_answer(self, payload):
        try:
            self._A.model_validate(payload)
            return True, "ok"
        except Exception as e:
            return False, "schema: " + str(e).splitlines()[0][:120]

    def check_tool(self, payload):
        try:
            self._T.model_validate(payload)
            return True, "ok"
        except Exception as e:
            return False, "schema: " + str(e).splitlines()[0][:120]
