# Clepse Naming Guide

> **English** | [中文](naming.zh-CN.md)

Use **Clepse** in English titles, prose and interface text. Use the corresponding local name in each translation, including the first mention. Keep bilingual comparisons here so readers can look up a name without encountering both forms throughout the documentation.

| Context | Name |
| --- | --- |
| English display name | **Clepse** |
| Simplified Chinese display name | **刻漏** (kè lòu) |
| Pinyin search alias | `kelou` |
| Repository and workspace root | `clepse` |
| Workspace packages | `@clepse/*` |
| Planned command name | `clepse` |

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

Water flows continuously, and the marks on the scale let you check the time at a glance. We wanted the same quiet rhythm for Clepse: you can open a list whenever you want to see what remains.

The image also fits the local-first design. As you edit and complete tasks, Clepse updates a local SQLite database. Your lists remain available on your device without an account or a connection to a sync server.

### 1.4 Usage

| Context | Form | Example |
| --- | --- | --- |
| English README and prose | Clepse | Open Clepse and select **Tasks**. |
| Chinese README and prose | 刻漏 | 打开刻漏，选择「守拙」。 |
| Search term | `kelou` | Pinyin lookup |
| Package import | `@clepse/core` | `import { Core } from "@clepse/core"` |
| Export filename | `clepse.md` | Same filename in both languages |

Use the full local name on its own. Omit parenthetical translations, slash-separated names and pinyin from headings and running text. Preserve the spelling and case of technical identifiers in every language.

---

## 2. English Name: Clepse

### 2.1 Etymology

Clepse is short for *clepsydra* (Greek κλεψύδρα), a water clock. Both product names refer to the same timekeeping device.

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

Clepse is pronounced /klɛps/. The Chinese phonetic rendering “克莱普斯” is a pronunciation aid only.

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

## 3. Pinyin Alias: `kelou`

`kelou` is the lowercase pinyin spelling of the Chinese name without tone marks. It can help people find the project by typing its pronunciation. Reserve it for search terms, community tags and mirror names. The main repository remains `clepse`.

---

## 4. Naming History

The table records the original shortlist and preliminary searches. Availability and counts can change. Check package registries and domains again before registration.

| Candidate | Reading | Letters | npm | PyPI | .app / .dev / .io | GitHub repo search | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Clepse** | 克莱普斯 | 6 | FREE | FREE | **all FREE** | **0** | **Adopted** |
| `kelou` | 刻漏 | 5 | FREE | FREE | .app taken, rest FREE | 12 | **Kept as alias** |
| Clepsa | 克莱普萨 | 6 | FREE | FREE | .app taken | 0 | Backup, not adopted |
| Clepsydra | 克莱普西德拉 | 9 | taken | FREE | taken | 61 | Dropped (awkward) |
| Horal | 霍拉尔 | 5 | FREE | FREE | all FREE | 120 (all "horaly") | Easy to say but means "of the hour" |
| Horologium | 霍洛洛吉乌姆 | 10 | FREE | FREE | all FREE | 74 | Too bookish |

The chosen English name is **Clepse**. The project's GitHub repository is [FelixDai/clepse](https://github.com/FelixDai/clepse).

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

## 5. List and View Names

The English labels describe what each list or view does. The table pairs them with their Chinese names for translators.

| English | Simplified Chinese | Role |
| --- | --- | --- |
| **Tasks** | 守拙 | Default list |
| **My Day** | 朝夕 | View of tasks selected for today |
| **Important** | 重要 | View of starred tasks |
| **Planned** | 计划内 | View of tasks with due dates |
| **Reminders** | 拾遗 | Planned list for tasks with reminders |
| **Private** | 一隅 | Planned list requiring re-authentication |

### 5.1 Allusions and Trade-offs

| Chinese | Allusion | Why chosen |
| --- | --- | --- |
| **守拙** | Tao Yuanming, *Returning to the Countryside*: "开荒南野际，**守拙**归园田" ("Clearing land at the southern wilds, I return to the fields, holding to my plainness") | Keeping to one's own simplicity, not showing off cleverness. The default list should have no personality — it should accept anything; the plainest stance holds everything. English `Tasks` rather than a literal `Hold Fast`, because a default list's name shouldn't carry emotion. |
| **拾遗** | Tang-dynasty remonstrance officer "左右拾遗", whose duty was "供奉讽谏、**补阙拾遗**" (to offer counsel and pick up what the throne had overlooked) | 拾遗 literally means **picking up what others missed** — exactly what a reminder does. Not literal `Gleaner` (too obscure); by meaning, `Reminders`. Not `Flagged`, which is To Do's "flagged" with a different meaning. |
| **朝夕** | *I Ching*, Qian: "君子终日乾乾，**夕**惕若厉" ("The noble one is diligent all day; at night still watchful"); idiom "只争朝夕" (seize every moment) | Morning is the plan for the day; evening is looking back. English `My Day` rather than `Morning & Evening`, because it is a smart list aligned with To Do's namesake feature. |
| **一隅** | *Records of the Grand Historian*, Annals of Qin: "**偏安一隅**" (content to hold one corner); Zhuge Liang's *Memorial on Going to War*: "苟全性命于乱世，不求闻达于诸侯" (the spirit of withdrawal) | 一隅 is "a corner". Emphasises keeping things private, unshared, only yours — matching local-first. English `Private` rather than `Corner`, because users need to instantly understand "this is private", not "this is a corner". |

### 5.2 Lists and Views

Each task belongs to one list. A task in **Tasks** can also appear in **My Day**, **Important** and **Planned** at the same time. Adding a star, choosing a due date or selecting a task for today leaves its original list unchanged.

---

## 6. Naming Rules

| Rule | Content |
| --- | --- |
| Documentation | Use the product and feature names of the document's language, including in headings, examples and tables. |
| UI copy | Translate built-in labels using §5. Preserve names users give their own lists. |
| Technical identifiers | Keep package names, paths, URLs and protocol fields unchanged across languages. |
| List identifiers | The SQL design reserves `tasks`, `reminders` and `private` for built-in lists. |
| My Day | `myDayDate` is the task field in TypeScript. The [SQL design](design.md) (§4.1) uses `my_day_date`. |
| Built-in lists | The design protects built-in lists from deletion and reserves the name **Private** for the locked list. |

---

## 7. Open Items

1. Whether to publish any of the private `@clepse/*` workspace packages to npm
2. Whether custom interfaces may override the built-in list and view labels
3. Trademark and app store availability (see §4.2)
