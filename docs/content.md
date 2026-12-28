# Content: explainer entries

- `src/data/entries.json`: 62 entries, one per thing or idea the player can look at.
- `src/data/images.json`: reference images for 47 entries (78 images): `src` (`public/assets/ref/<id>-<n>.webp`, ≤1200 px), `w`, `h`, `caption{sah,en,ru}`, `credit`, `license`, `url`; credits in `docs/credits.md`. None yet: baay-bayanay, mas-yagas, mogol-urasa, munkha, muus-tunnuk, ottuk-mas, sacred-birch, salama, syarga, tupte, tuu, kytalyk, woodpecker, spirit-larch, bear.
- An entry's saying on the stage: `say` in `src/data/views.json` (`docs/ui.md`).

| Field | What |
|---|---|
| `id`, `category`, `related[]` | key, journal group (`CATS` in `src/ui/ui.js`), cross-links |
| `sah`, `translit`, `ru` | the term in Sakha, Latin (scheme below), Russian |
| `name` | `{sah, en, ru}`: the thing's name where the title's head is not one |
| `title`, `short`, `body` | `{en, sah, ru}`: heading, one-liner, full text |
| `facts` | `{en: [], sah: [], ru: []}`: same count and order in every language |
| `sources[]`, `confidence`, `notes` | research trail (`confidence` high/medium/low); `notes` = English design guidance, never shown |

## Names (`src/ui/names.js`)
- A thing's name in a language: the head of `title.<lang>` (up to " — "), else `name`; a label's: its own text less a bracketed Sakha word.
- English: the English name, else the Sakha word in Latin (`translit`); never Cyrillic: Sakha shown beside English (names, riddles, answers) goes through `sakha(s, lang)`.
- English text has no Cyrillic: every Sakha word in it, quoted ones included, in a phonetic Latin: ө ö, ү ü (үө üö), ыа ïa (Ыаҕас Ïaghas, Ыһыах Yhïakh), иэ ie, уо uo, ҥ ng, ҕ gh, һ h, дь dj, нь ny (ni before ы: Anniyy), х kh, ч ch, ы y, й y, э e, the rest as usual, long vowels doubled; proper names capitalised (Ürüng Aar Toyon).
- Places in Sakha land: the Sakha form in every language, as the Sakha text names it (Мүрү / Mürü, Үс Хатыҥ / Üs Khatyng, Мэҥэ Хаҥалас / Menge Khangalas, Сунтаар / Suntaar); Russian adds Russian endings («в Сунтааре»). English and Russian keep the official names of Yakutsk, the Lena and Nikolsky.
- Russian: the Russian name, else the Sakha word as written («Балаҕан», not «Балаган»).
- Sakha words in Russian text, everywhere, keep Sakha spelling with Russian endings («в балаҕане», «ураһы», «чороона»); real Russian words stay (кумыс, амбар, камелёк).
- Shown Sakha first, then fading into the chosen language; with Sakha chosen, Sakha only.

## Riddles (`src/data/riddles.json`)
- Attested таабырын only, wording as in the source (`source`); `answers`: entry ids that solve it; `answer`: the source's own, in Sakha; en/ru by hand.

## Language and voice
- Sakha and Russian are written by hand (no machine translation); terms checked in sakhatyla.ru and sah.wikipedia.org (`docs/terms.md`). Russian is written from the EN.
- Sakha-centred: «саха» / «народ саха» / "Sakha" for people and culture; «якутский» only for places, breeds (якутская лошадь/корова) and the trade term «якутский нож».
- No in-text citations (Wikipedia, Jochelson, Seroshevsky…): sources live in `sources[]`. Beliefs and living customs are stated as held, in the present.
- Russian tone: a museum guide, no English calques («стороны дома называют», not «читать дом»; cm, not feet); questions to the player impersonal («Какую ленточку повязать?»).
- Орон: never «нары»; first use «орон — широкая лавка-лежанка», then «орон» (орона, на ороне, ороны) or «лежанка»/«лавка» in labels.
- Балаҕан is «балаҕан», not «якутская юрта» or «изба»; хотон is «хотон (хлев)». No «инородцы», «туземцы», «примитивный»; a shaman is «шаман» (ойуун).
- Russian glosses «восток», «святцы», «строганина», «чернь» stay Russian on purpose.
- Муус устар = April (sah.wikipedia «Муус устар»).
- `dyedyen` = small hand-picked wild strawberry (Fragaria vesca / F. viridis) gathered into a birch-bark тууйас; verb дьэдьэннээ=. `mas-yagas` = the carried wooden water pail; `ygas-bucket` = the birch-bark milk bucket. Rain idiom «ыаҕастаах уунан кутар» (sakhatyla).
- Gifts (the fire's food, kymys, milk, ribbons) are put, laid, given, poured or sprinkled, never thrown, tossed or flung, in all three languages.
- Wood and firewood words: `docs/terms.md`.

## Sources
- Олесова et al., «Якутские слова в русской речи» (2025): `choron` матаарчах, `dairy-cream` чабычах, `kymys` симиир, `khamyiakh-ladle` hollows, `oron` сандалы.
- Forge pass names (уһугун тарт, хаптат, биитин таптай, `src/models/yardlife/smithy.js`): a 2023 school programme, medium confidence.
- Facts and their sources (sah.wikipedia, sakhatyla.ru, Jochelson 1933, Bravina & Ivanova-Unarova 2020, Danilova 2014, Nikolaev 2023 / 2026): `alaas` Мүрү ~41 km round · `muus-tunnuk` a cow's afterbirth, кэнэҕэски · `kuruo` the быар бүтэй gloss as one explanation · `birch-bark` items, season June–July · `mas-yagas` 'many households' · `munkha`, `saddle` EN wording · `clothing` дьабака fur band (sable, beaver, lynx) · `serge`, `ysyakh` аар баҕах (түһүлгэ = the festival ground) · `salama` саппай = short hair at the root of the tail · `sacred-birch` without кэрэх (a blood sacrifice to evil spirits) · `baay-bayanay`, `algys` барыылаах = swift, eldest of nine spirits · `sakha-calendar` two halves counted 1–15 and 15–1, бииринньик · `khomus` сыҥаах · `knife` удьурҕай · `horse-and-cow` арыы. Not yet read: Seroshevsky 1896, Pekarsky.
