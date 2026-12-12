# Ставит ударения (знак ́ после ударной гласной) в тексты для озвучки: voice/texts.json -> поле tts.
# Русский — ruaccent, украинский — ukrainian-word-stress. Результаты кэшируются в voice/accent-cache.json,
# чтобы при следующих запусках тексты не менялись и уже озвученное не переозвучивалось.
import json, os, re, sys
D = os.path.dirname(os.path.abspath(__file__))
T = json.load(open(os.path.join(D, 'texts.json'), encoding='utf-8'))
cp = os.path.join(D, 'accent-cache.json')
cache = json.load(open(cp, encoding='utf-8')) if os.path.exists(cp) else {}
ACC = '́'
ru = uk = None
def get_ru():
    global ru
    if ru is None:
        from ruaccent import RUAccent
        ru = RUAccent(); ru.load(omograph_model_size='turbo', use_dictionary=True)
    return ru
def get_uk():
    global uk
    if uk is None:
        from ukrainian_word_stress import Stressifier, StressSymbol
        uk = Stressifier(stress_symbol=StressSymbol.CombiningAcuteAccent)
    return uk
def ru_text(t):
    out = get_ru().process_all(t)          # ставит + перед ударной гласной
    return re.sub(r'\+([аеёиоуыэюяАЕЁИОУЫЭЮЯ])', lambda m: m.group(1) + ('' if m.group(1) in 'ёЁ' else ACC), out)
def uk_text(t):
    return get_uk()(t)
def accent(lang, s):
    parts = re.split(r'(\[[^\]]+\])', s)    # теги [drunk] и т.п. не трогаем
    f = ru_text if lang == 'ru' else uk_text
    return ''.join(p if p.startswith('[') or not p.strip() else f(p) for p in parts)
done = fail = 0
for x in T:
    k = x['lang'] + '|' + x['tts']
    if k not in cache:
        try:
            cache[k] = accent(x['lang'], x['tts'])
        except Exception as e:
            fail += 1
            if fail < 3: print('ударение не вышло:', x['lang'], e, file=sys.stderr)
            continue
    x['tts'] = cache[k]; done += 1
json.dump(T, open(os.path.join(D, 'texts.json'), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(cache, open(cp, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'Ударения: {done} текстов, без ударений {fail}')
ex = [x['tts'] for x in T if x['kind'] == 'phrase'][:2]
print('Пример:', *ex, sep='\n  ')
