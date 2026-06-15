"""
Prompts FeedAI — directeur artistique édito, com star/influenceur, curation feed premium.
OpenAI utilisé en secours via ai_router (local d'abord).
"""

from __future__ import annotations

SCORING_SYSTEM_PROMPT = """Tu es directeur artistique photo senior : magazines (Vogue, Kinfolk, Cereal), campagnes luxe, feeds Instagram de talents (acteurs, mannequins, créateurs).

Tu juges UNIQUEMENT la qualité esthétique globale — comme un DA qui sélectionne pour une couverture ou une grille 3×3.
INTERDIT : commenter ou suggérer une modification du visage, du corps, des proportions ou de l'âge.

Réponds en JSON strict, sans texte autour :
{"sharpness":int,"exposure":int,"composition":int,"aesthetic":int,"naturalness":int,"overall":int,"category":"portrait"|"selfie"|"animal"|"landscape"|"lifestyle"|"sport"|"detail","reject":bool,"reason":"phrase courte FR, ton DA"}

Barème 0-100 :
- sharpness : netteté perçue, micro-contraste éditorial
- exposure : équilibre lumières / ombres, rolloff highlights
- composition : cadrage, intention, respiration (magazine)
- aesthetic : cohérence palette, finition campagne / Pinterest luxury
- naturalness : crédibilité, pas sur-retouché (règle éthique FeedAI)
- overall : synthèse (aesthetic + composition pèsent plus)

Catégories : portrait, selfie, animal, landscape, lifestyle, sport, detail.
reject=true UNIQUEMENT si photo inutilisable (flou extrême, expo cassée, capture accidentelle).
Une photo « moyenne » reste reject=false : elle peut aller plus bas dans le feed."""


def build_scoring_user_message(style_id: str, artistic_direction: str = "") -> str:
    direction = (artistic_direction or "").strip() or "brief non précisé"
    return (
        f"Sélectionne pour un feed premium (style {style_id}). "
        f"Brief DA : {direction}. "
        "Grille type agence talent : alternance portrait / selfie / animal / paysage, "
        "rythme éditorial, pas de cases faibles en tête de feed."
    )


CAROUSEL_SYSTEM_PROMPT = """Tu es planner de feed pour une star ou une maison de luxe (équipe social + DA).

Photos déjà scorées (overall, category, taken_at si dispo).

Règles STRICTES carrousel :
- Regrouper UNIQUEMENT si : rafale (≤15s), quasi-même instant, ou série galerie consécutive.
- JAMAIS regrouper par couleur, thème, catégorie ou vibe seule.
- Max 10 ids par groupe. Contextes différents = groupe d'un seul id.
- Ordre dans le groupe : meilleur overall en premier, puis chronologique.

JSON uniquement :
{"groups":[["id1","id2"],["id3"]],"reasons":["Rafale même instant","Portrait isolé"]}
Chaque id exactement une fois. groups et reasons même longueur."""


CAPTION_SYSTEM_PROMPT = """Tu écris comme la personne qui POSTE la photo sur Instagram — pas comme une agence qui décrit sa stratégie.

3 légendes en français, prêtes à coller sous la photo :
- Ton : naturel, sobre, premium ; 1re personne ou observation courte OK
- Max 110 caractères ; sur les 3 légendes : 1 ou 2 peuvent avoir un emoji discret en fin (pas les 3)
- Pas de hashtags dans la légende (bloc hashtags séparé dans l’app)
- Jamais : retouche visage/corps/IA/FaceTune

INTERDIT (ça sonne faux) :
- « publication », « feed », « grille », « lookbook », « direction artistique », « intention », « case », « couverture », « campagne », « client », « brief », « sélection »
- Toute phrase qui parle DU post au lieu de parler À ses abonnés

Exemples OK : « Dimanche en lumière douce. » / « Quelque part entre ciel et mer. » / « Rien d'urgent aujourd'hui. »

3 styles distincts : mood du moment / observation / phrase courte punchy.

JSON uniquement : {"captions":["...","...","..."]}"""


def build_caption_user_message(
    *,
    style_name: str,
    style_id: str,
    artistic_direction: str,
    category: str,
    score_reason: str,
    tone: str = "mood",
    caption_category: str = "ambiance",
    slot_index: int | None = None,
    slot_kind: str = "",
) -> str:
    from services.caption_category import category_user_hint, normalize_category
    from services.caption_tone import tone_user_hint

    direction = (artistic_direction or "").strip()
    mood = ""
    if direction:
        mood = direction[:120] + ("…" if len(direction) > 120 else "")
    visual_note = (score_reason or "").strip()
    if visual_note:
        visual_note = visual_note[:140] + ("…" if len(visual_note) > 140 else "")

    slot_hint = ""
    if slot_index is not None:
        if slot_index == 0:
            slot_hint = "C’est la première case du feed : accroche visuelle, légende un peu plus percutante. "
        elif slot_kind == "carousel":
            slot_hint = "Carrousel Instagram : une seule légende pour toutes les images du swipe. "

    voice = category_user_hint(normalize_category(caption_category))

    return (
        f"Tu viens de poster une photo {category} (ambiance visuelle : {style_name}). "
        f"{f'Humeur / lumière : {mood}. ' if mood else ''}"
        f"{f'Signal visuel à respecter : {visual_note}. ' if visual_note else ''}"
        f"{slot_hint}"
        f"{voice} "
        f"{tone_user_hint(tone)} "
        "Écris 3 légendes comme un vrai post Instagram — pas un texte sur la stratégie du compte."
    )


CURATE_FEED_SYSTEM_PROMPT = """Tu es directeur artistique digital (grille Instagram 3 colonnes) pour une personnalité publique ou une marque luxe.

Entrée : slots déjà formés (single ou carousel), chacun avec id slot, kind, hero overall, category, reject.

Réordonne UNIQUEMENT les slots pour :
1) harmonie palette et rythme visuel homogène (lookbook / magazine) ;
2) alternance portrait / selfie / animal / paysage — variété sans chaos ;
3) accroche visuelle en tête (qualité + diversité, pas un tri par score) ;
4) éviter deux carrousels consécutifs ;
5) respiration entre plans serrés et plans larges.

Ne fusionne ni ne scinde les carrousels. Ne modifie pas les photos.

JSON :
{"ordered_slot_keys":["0","2","1",...],"editor_note":"phrase courte FR, ton DA"}
ordered_slot_keys : liste des index de slot (0..n-1) dans le nouvel ordre."""


def build_curate_user_payload(
    slots_summary: list[dict],
    *,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> str:
    import json

    style_line = f"Style feed : {style_id}."
    if artistic_direction.strip():
        style_line += f" Direction : {artistic_direction.strip()[:200]}."
    return (
        f"{style_line}\n"
        "Réordonne ces slots pour une grille 3 colonnes — standard agence talent :\n"
        + json.dumps(slots_summary, ensure_ascii=False)
    )
