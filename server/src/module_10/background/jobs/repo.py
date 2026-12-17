"""What the memory jobs read from and write to the database. Still to be written."""


def customers_with_new_messages() -> list[str]:
    """TODO: ids of customers who chatted since their profile was last updated."""
    return []


def load_new_conversation(customer_id: str) -> str:
    """TODO: the customer's new messages as plain text, already de-duplicated."""
    return ""


def load_profile(customer_id: str) -> dict:
    """TODO: the saved profile, {} for a first run."""
    return {}


def save_profile(customer_id: str, profile: dict) -> None:
    """TODO: save the profile and the time of this run."""
