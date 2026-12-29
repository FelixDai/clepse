# Naming

> **English** | [中文](naming.zh-CN.md)

| Item | Value |
| --- | --- |
| Chinese name | **刻漏** (kè lòu) |
| English name | **Clepse** |
| Pinyin alias | **Kelou** |
| npm package | `clepse` |
| Repository | `clepse` |
| CLI | `clepse` |

---

## 1. Chinese Name: 刻漏

### 1.1 What It Is

A *kelou* is an ancient Chinese timekeeper. A vessel of water (the "leak pot", 漏壶) has a small hole at the bottom through which water drips at a steady rate into a receiving vessel; in that vessel floats a graduated arrow, and the rising water lifts the arrow so you read the time off the scale. Sand was also used as a variant (the hourglass).

"刻" means a marking or graduation; "漏" means to drip or leak. **Together they describe the device's working principle — read the graduation from what has leaked — which is the whole meaning of its name.**

### 1.2 References

| Source | Text | Note |
| --- | --- | --- |
| 《周礼·夏官·挈壶氏》 (*Rites of Zhou*, Office of the *Qiehu*) | "挈壶氏掌挈壶以令军井……凡军事，县壶以序聚𣝓；凡丧，县壶以代哭者，皆以水火守之，分以日夜。" | Earliest official record; by the Zhou there were already officers in charge of the water clock |
| 《史记·司马穰苴列传》 (*Records of the Grand Historian*, Sima Rangju) | "穰苴先驰至军，立表下漏待贾。" | "Setting the gnomon and the drip" is direct evidence that water clocks timed troops by the Warring States period |
| 《说文解字》 (*Shuowen Jiezi*) | "漏，以铜受水，刻节，昼夜百刻。" | Xu Shen's definition: a bronze vessel holds water, marked intervals, one hundred ke (units) per day and night |
| 唐·李肇《唐国史补》 (Tang, Li Zhao) | Records the water-clock regulations and the *qiehu* office | Under the Tang the water clock was administered by the Directorate of Astronomy (太史局) |
| 《新唐书·百官志》 (*New Book of Tang*, Offices) | "漏刻博士……掌知漏刻，凡孔壶为漏，浮箭为刻。" | **"孔壶为漏，浮箭为刻"** — eight characters that summarise the construction: a holed pot makes the drip; a floating arrow makes the scale |

"孔壶为漏，浮箭为刻": the pot is holed, hence "leak"; the arrow is graduated, hence "mark". These eight characters are almost a footnote to the product name.

### 1.3 Why This Name

**Reason 1: the structure matches the product's technical shape.**

A *kelou* has two parts: a continuously flowing source (漏) and a readable state (刻). This project has the same: a continuously changing stream of tasks (edits, completions, deletions) and a local snapshot readable at any time (SQLite). **The graduation is the view.**

**Reason 2: it pinpoints where todo anxiety actually comes from.**

The water keeps dripping whether or not you're doing something else. The essence of a todo list is not "too many things" but **time flowing away while you haven't checked how much is left**. The image carries that anxiety naturally, yet stays quiet — it doesn't nag, it only shows.

**Reason 3: it points the opposite way from To Do.**

`To Do` is an imperative aimed at the user: **you go do**. 刻漏 is a noun, a device that runs by itself sitting there: **time is passing, look for yourself**. That isn't wordplay — it decides whether the product is a "nagging tool" or an "observing tool". We choose the latter.

**Reason 4: it fits the technical positioning.**

A water clock is **an object kept in your own house**: no network, no reporting to anyone. That matches "local-only by default, single-user self-hosted". A cloud todo app would better be called "hub" or "collab"; a thing-like name like 刻漏 only belongs to a local-first product.

### 1.4 Usage

| Context | Form | Example |
| --- | --- | --- |
| Chinese product name | 刻漏 | 「打开刻漏」 ("Open Clepse") |
| Chinese mention (written) | 刻漏 | 「用刻漏记一下」 ("note it in Clepse") |
| Chinese mention (spoken/short) | 刻漏 (no abbreviation) | Don't shorten to "漏" — too ambiguous |
| English product name | Clepse | "Open Clepse" |
| Pinyin alias | Kelou | Repo mirror, community tag, search fallback |
| Code identifier | `clepse` | `clepse-core`, `clepse-server` |
| CLI | `clepse` | `clepse --version` |

**Don'ts**:

- Don't abbreviate to "漏" or "刻" (ambiguous, loses the image)
- Don't transliterate "克莱普斯" as the official name (only for pronunciation notes)
- Don't mix Clepse into Chinese UI (Chinese UI uses 刻漏 throughout; English UI uses Clepse throughout)

---

## 2. English Name: Clepse

### 2.1 Etymology

`Clepse` is cut from **clepsydra** (Greek κλεψύδρα), "water clock" — the literal translation of 刻漏.

Broken down:

| Part | Greek | Meaning |
| --- | --- | --- |
| Root 1 | κλέπτω (kleptō) | **to steal** |
| Root 2 | ὕδωρ (hydōr) | **water** |
| Compound | κλεψύδρα | **"water-stealer"** |

So clepsydra literally means not "water clock" but "**the thing that steals water**" — because water is stolen bit by bit, and time with it.

This complements the Chinese name: Chinese describes the **construction** (holed pot, floating arrow, scale); Greek describes the **effect** (water being stolen). Two names pointing at the same thing from opposite ends.

The word entered Latin as `clepsydra` and survived in English as the literary term for a water clock, also used for ancient timekeepers in general. In 18th-century English it appeared alongside `water clock` and `water glass`.

### 2.2 Why Shorten to Clepse

`clepsydra` is **awkward to say**:

- Stress on the second of three syllables; Chinese speakers read it as "克莱普西德拉" (5 syllables)
- The ending `-dra` is a rare consonant cluster
- Nothing in daily life rhymes with it, so memory has no hook

`Clepse` (pronounced /klɛps/, "克莱普斯") instead:

| | Clepsydra | Clepse |
| --- | --- | --- |
| Syllables (Chinese reading) | 5 | 2–3 |
| Letters | 9 | 6 |
| Ending | -dra (rare) | -pse (same family as eclipse, apse — familiar) |

The `-pse` ending isn't strange in English (eclipse, apse, glimpse), which gives it immediate familiarity and is the direct reason it's easier to say than Clepsydra.

### 2.3 Usage

| Context | Form | Note |
| --- | --- | --- |
| Official name | Clepse | Capitalised; not italicised in prose |
| Package / command | `clepse` | All lowercase |
| Plural / possessive | Don't say "Clepses" | A product name isn't used as a common noun |
| Adjective | Avoid | Not "Clepse-style"; just say "like Clepse" |

**Note**: don't write `Clepse™` or `CLEPSE` (all caps). All caps hurts legibility at small sizes and reads like an acronym.

---

## 3. Pinyin Alias: Kelou

Keeping `kelou` has narrow but practical uses:

| Use | Note |
| --- | --- |
| Search fallback | People type "刻漏" as pinyin; `kelou` finds it |
| Repo mirror | Chinese-community mirrors can use `kelou`, no clash with the main `clepse` |
| Domain fallback | `kelou.dev`, `kelou.io` are free (`.app` taken) |
| Spoken introduction | For audiences unfamiliar with English, "刻漏, pinyin kelou" is quicker than spelling Clepse |

**Not used as the product display name**: English speakers can't pronounce `kelou` (they read "KAY-loh"), and GitHub already has 12 repositories named that (2 related to the Chinese 刻漏) — insufficient distinctiveness.

---

## 4. Naming Check Results

All candidates were checked against npm, PyPI, GitHub users/repos, and `.app` / `.dev` / `.io` domains.

| Candidate | Reading | Letters | npm | PyPI | .app / .dev / .io | GitHub repo search | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Clepse** | 克莱普斯 | 6 | FREE | FREE | **all FREE** | **0** | **Adopted** |
| **Kelou** | 刻漏 | 5 | FREE | FREE | .app taken, rest FREE | 12 | **Kept as alias** |
| Clepsa | 克莱普萨 | 6 | FREE | FREE | .app taken | 0 | Backup, not adopted |
| Clepsydra | 克莱普西德拉 | 9 | taken | FREE | taken | 61 | Dropped (awkward) |
| Horal | 霍拉尔 | 5 | FREE | FREE | all FREE | 120 (all "horaly") | Easy to say but means "of the hour" |
| Horologium | 霍洛洛吉乌姆 | 10 | FREE | FREE | all FREE | 74 | Too bookish |

`clepse` is the only candidate clean on all four (package, domain, repo, user).

### 4.1 Known Collisions

| Name | Collision | Impact |
| --- | --- | --- |
| `kelou` | 12 GitHub repos, incl. `akira-cn/kelou-wy` (3★), `AAndy-bo/kelou` (1★), related to 刻漏 | Acceptable for an alias |
| `clepsydra` | npm `clepsydra` (2018, 2 versions, no repo URL); GitHub `marcosviniciusdev3/clepsydra` (Go, "Almost a todo list", 0★, 2025-01) | Spelling dropped, no impact |
| `clepsa` | GitHub `dlchet/clepsammia` (TypeScript, 0★) | Not adopted |

### 4.2 Not Yet Verified (confirm before launch)

1. **Trademark**: CNIPA (China), USPTO (US) classes 9 (software) and 42 (SaaS)
   - `刻漏` is an old artefact name; moderate registration likelihood, class 9 needs a real search
   - `Clepse` is a coined word with more room to register
2. **Chinese search**: WeChat, Xiaohongshu, App Store for "刻漏" — confirm no product in the same category
3. **App store availability**: whether App Store / Google Play has an app of the same name

---

## 5. Built-in List Names

English names follow Microsoft To Do convention; no literary translations.

| Chinese | English | Identifier | Note |
| --- | --- | --- | --- |
| 守拙 | **Tasks** | `tasks` | Default list, same name as To Do's default |
| 拾遗 | **Reminders** | `reminders` | Holds tasks with reminders |
| 朝夕 | **My Day** | `my-day` / `myDay` | Smart list, same meaning as To Do |
| 一隅 | **Private** | `private` | Private list, requires re-verification |

### 5.1 Allusions and Trade-offs

| Chinese | Allusion | Why chosen |
| --- | --- | --- |
| **守拙** | Tao Yuanming, *Returning to the Countryside*: "开荒南野际，**守拙**归园田" ("Clearing land at the southern wilds, I return to the fields, holding to my plainness") | Keeping to one's own simplicity, not showing off cleverness. The default list should have no personality — it should accept anything; the plainest stance holds everything. English `Tasks` rather than a literal `Hold Fast`, because a default list's name shouldn't carry emotion. |
| **拾遗** | Tang-dynasty remonstrance officer "左右拾遗", whose duty was "供奉讽谏、**补阙拾遗**" (to offer counsel and pick up what the throne had overlooked) | 拾遗 literally means **picking up what others missed** — exactly what a reminder does. Not literal `Gleaner` (too obscure); by meaning, `Reminders`. Not `Flagged`, which is To Do's "flagged" with a different meaning. |
| **朝夕** | *I Ching*, Qian: "君子终日乾乾，**夕**惕若厉" ("The noble one is diligent all day; at night still watchful"); idiom "只争朝夕" (seize every moment) | Morning is the plan for the day; evening is looking back. English `My Day` rather than `Morning & Evening`, because it is a smart list aligned with To Do's namesake feature. |
| **一隅** | *Records of the Grand Historian*, Annals of Qin: "**偏安一隅**" (content to hold one corner); Zhuge Liang's *Memorial on Going to War*: "苟全性命于乱世，不求闻达于诸侯" (the spirit of withdrawal) | 一隅 is "a corner". Emphasises keeping things private, unshared, only yours — matching local-first. English `Private` rather than `Corner`, because users need to instantly understand "this is private", not "this is a corner". |

### 5.2 Differences from To Do

To Do's default list is `Tasks` and its "My Day" is `My Day`; both are kept. But To Do's `Flagged` (star) and `Planned` (with a due date) have **no** counterpart list here — starring is a task attribute (`importance` field), not a list. `Reminders` and `Private` are new in this project.

Why: To Do's smart lists are "several views of the same set of tasks"; our positioning is closer to "four spaces of different natures" — a default landing place, a reminder pile, a today view, a private zone. **Views can multiply indefinitely; spaces must be few**, or users won't know where to put things.

---

## 6. Naming Rules

| Rule | Content |
| --- | --- |
| Code identifiers | Always English (`tasks` / `reminders` / `my-day` / `private`) |
| UI copy | Switches by locale: four Chinese names in Chinese UI, four English names in English UI, **no transliteration** |
| Variable naming | `My Day` is `myDay` (code) / `my-day` (config & filenames) |
| DB field | Stays `my_day_date` (see design doc §4.1) |
| Built-in lists | None of the four can be deleted; renameable (except `Private`, locked state in v1 design) |

---

## 7. Open Items

1. Whether npm `clepse` should register a scope (`@clepse/*`) for split package publishing
2. Whether the four lists' English names should allow localised overrides (custom UI users may want another language)
3. Trademark and app store availability (see §4.2)
