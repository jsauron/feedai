from services.caption_category import (
    category_system_addon,
    emoji_target_for_category,
    normalize_category,
)


def test_normalize_category_defaults():
    assert normalize_category("") == "ambiance"
    assert normalize_category("decale") == "decale"
    assert normalize_category("unknown") == "ambiance"


def test_decale_in_system_addon():
    assert "DÉCALÉ" in category_system_addon("decale")


def test_minimal_emoji_target_zero():
    assert emoji_target_for_category("minimal") == (0, 0)


def test_quote_category_supported_without_emoji():
    assert normalize_category("quote") == "quote"
    assert "CITATION" in category_system_addon("quote")
    assert emoji_target_for_category("quote") == (0, 0)
