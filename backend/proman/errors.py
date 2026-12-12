from typing import Literal

ErrorCode = Literal["not_found", "invalid", "conflict"]


class ProManError(Exception):
    """An expected failure with a message meant for the user (or the agent relaying it)."""

    def __init__(self, code: ErrorCode, message: str):
        super().__init__(message)
        self.code = code
        self.message = message
