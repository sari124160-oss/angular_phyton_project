from models import Recipe


def find_matching_recipes(user_ingredients):
    results = []
    user_set = set(user_ingredients)

    for recipe in Recipe.query.all():
        recipe_set = {i.name for i in recipe.ingredients}
        if not recipe_set:
            continue

        score = len(user_set & recipe_set) / len(recipe_set) * 100
        if score >= 20:
            results.append({
                'id': recipe.id,
                'title': recipe.title,
                'type': recipe.type,
                'match_score': round(score, 2)
            })

    return sorted(results, key=lambda r: r['match_score'], reverse=True)
