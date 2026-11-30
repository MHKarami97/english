import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SIBLING_DATA_REPO = join(process.cwd(), '..', 'english-word', 'data');
const OUT_ROOT = process.argv[2] || (existsSync(SIBLING_DATA_REPO) ? SIBLING_DATA_REPO : join(process.cwd(), 'public', 'data'));
const VAHID_BASE = 'https://cdn.jsdelivr.net/gh/VahidN/EnglishToPersianDictionaries@master/Dictionaries';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

async function fetchOnce(url) {
  const args = process.platform === 'win32'
    ? ['--ssl-no-revoke', '-fsSL', '--connect-timeout', '15', '--max-time', '60', url]
    : ['-fsSL', '--connect-timeout', '15', '--max-time', '60', url];
  const cmd = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const { stdout } = await execFileAsync(cmd, args, { maxBuffer: 25 * 1024 * 1024, encoding: 'utf8' });
  return stdout.replace(/^\uFEFF/, '');
}

async function fetchText(url, retries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await fetchOnce(url);
    } catch (error) {
      lastError = error;
      if (attempt < retries) await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
  throw lastError;
}

async function fetchJson(url) {
  return JSON.parse(await fetchText(url));
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await worker(items[index], index);
      }
    }),
  );
  return results;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // skip CR
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function csvToObjects(text) {
  const rows = parseCsv(text);
  const headers = rows[0]?.map((h) => h.trim()) ?? [];
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((header, idx) => {
      obj[header] = (cols[idx] ?? '').trim();
    });
    return obj;
  });
}

async function fetchVahidDict(folder) {
  const chunks = await mapPool(LETTERS, 6, async (letter) => {
    try {
      const data = await fetchJson(`${VAHID_BASE}/${folder}/${letter}.json`);
      return Array.isArray(data?.Words) ? data.Words : [];
    } catch {
      return [];
    }
  });
  return chunks.flat();
}

const HAS_PERSIAN = /[\u0600-\u06FF]/;
const CLEAN_LATIN = /^[a-zA-Z][a-zA-Z0-9\s'’\-.,!?/()]{0,120}$/;

function cleanMeanings(meanings) {
  if (!Array.isArray(meanings)) return [];
  const seen = new Set();
  const out = [];
  for (const item of meanings) {
    const text = String(item ?? '').replace(/\s+/g, ' ').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

function splitEnglishAndPersian(meanings) {
  const fa = [];
  const en = [];
  for (const m of cleanMeanings(meanings)) {
    if (HAS_PERSIAN.test(m)) fa.push(m);
    else en.push(m);
  }
  return { fa, en };
}

function highlightTerm(sentence, term) {
  if (!sentence || !term || sentence.includes('<strong>')) return sentence;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b(${escaped}(?:s|es|ed|ing|d)?)\\b`, 'i');
  return sentence.replace(re, '<strong>$1</strong>');
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function titleCase(slug) {
  return slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

async function writeJson(relativePath, value) {
  const target = join(OUT_ROOT, relativePath);
  await mkdir(join(target, '..'), { recursive: true });
  await writeFile(target, JSON.stringify(value));
}

async function main() {
  console.log('1/6 Downloading VahidN English-Persian dictionaries, IPA, and Oxford 3000...');
  const [eew1, eew2, gen1, gen2, ipaRaw, oxfordCsv] = await Promise.all([
    fetchVahidDict('essential-english-words'),
    fetchVahidDict('essential-english-words-2'),
    fetchVahidDict('generic-1'),
    fetchVahidDict('generic-2'),
    fetchText('https://cdn.jsdelivr.net/gh/open-dict-data/ipa-dict@master/data/en_US.txt'),
    fetchText('https://cdn.jsdelivr.net/gh/ciwga/Oxford3000_Vocab@main/oxford3000_vocabulary_with_collocations_and_definitions_datasets.csv'),
  ]);

  const ipaMap = new Map();
  for (const line of ipaRaw.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab <= 0) continue;
    const word = line.slice(0, tab).trim().toLowerCase();
    const ipa = line.slice(tab + 1).split(',')[0].trim();
    if (word && ipa && !ipaMap.has(word)) ipaMap.set(word, ipa);
  }

  const enFaMap = new Map();
  const addEnFa = (rawWord, meanings) => {
    const key = String(rawWord ?? '').trim().toLowerCase();
    if (!key || !/^[a-z][a-z\s'-]{0,50}$/.test(key)) return;
    const { fa } = splitEnglishAndPersian(meanings);
    if (fa.length === 0) return;
    const prev = enFaMap.get(key) ?? [];
    for (const m of fa) {
      if (!prev.includes(m) && prev.length < 4) prev.push(m);
    }
    enFaMap.set(key, prev);
  };
  for (const entry of [...eew1, ...eew2, ...gen1, ...gen2]) {
    addEnFa(entry.EnglishWord, entry.Meanings);
  }

  console.log('2/6 Parsing Oxford 3000 + Collocations...');
  const oxfordRows = csvToObjects(oxfordCsv);
  const oxfordWords = [];
  const collocationItems = [];
  const seenCollocations = new Set();
  const dictByWord = new Map();

  for (const row of oxfordRows) {
    const word = row.Word;
    if (!word) continue;
    const key = word.toLowerCase();
    const ipa = ipaMap.get(key) ?? '';
    const pos = row['Part of Speech'] || '';
    const def = row.Definition || '';
    const ex = row['Example Sentence'] || '';
    const synonyms = row.Synonyms && row.Synonyms !== 'none'
      ? row.Synonyms.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const collocations = row.Collocations && row.Collocations !== 'none'
      ? row.Collocations.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const faList = enFaMap.get(key) ?? [];
    const fa = faList.slice(0, 3).join('، ');

    dictByWord.set(key, {
      w: word,
      fa: faList,
      ...(ipa ? { ipa } : {}),
      ...(pos ? { pos } : {}),
      ...(def ? { def } : {}),
      ...(ex ? { ex } : {}),
      ...(synonyms.length ? { syn: synonyms.slice(0, 4) } : {}),
      ...(collocations.length ? { col: collocations.slice(0, 4) } : {}),
    });

    oxfordWords.push({
      en: word,
      pron: [ipa, pos].filter(Boolean).join(' '),
      desc: synonyms.length ? `${def} (Synonyms: ${synonyms.slice(0, 3).join(', ')})` : def,
      exam: highlightTerm(ex, word),
      fa,
      image: '',
      sound: '',
    });

    for (const col of collocations) {
      const colKey = col.toLowerCase();
      if (seenCollocations.has(colKey) || col.length < 4) continue;
      seenCollocations.add(colKey);
      collocationItems.push({
        en: col,
        pron: pos,
        desc: `Common collocation with "${word}" — ${def}`,
        exam: highlightTerm(ex, word),
        fa: fa ? `${word}: ${fa}` : '',
        image: '',
        sound: '',
      });
    }
  }

  const oxfordUnits = chunk(oxfordWords, 50).map((wordlist, i) => ({
    en: `Oxford 3000 — Set ${i + 1}`,
    image: '',
    wordlist,
  }));
  await writeJson('packs/oxford/data.json', { flashcard: oxfordUnits });

  const collocationUnits = chunk(collocationItems.slice(0, 1200), 40).map((wordlist, i) => ({
    en: `Collocations — Set ${i + 1}`,
    image: '',
    wordlist,
  }));
  await writeJson('packs/collocations/data.json', { flashcard: collocationUnits });

  console.log('3/6 Building Idioms & Phrases pack from all idiom sources...');
  const [vahidIdioms1, vahidIdioms2, vahidIdioms3, vahidIllus, vahidSlang, vahidCinema1, vahidAviation, baiangoCsv, idiomKb, travelJson] =
    await Promise.all([
      fetchVahidDict('idioms-1'),
      fetchVahidDict('idioms-2'),
      fetchVahidDict('idioms-3'),
      fetchVahidDict('illustrated-idioms'),
      fetchVahidDict('chat-slang'),
      fetchVahidDict('cinema-1'),
      fetchVahidDict('aviation'),
      fetchText('https://cdn.jsdelivr.net/gh/baiango/english_idioms@main/idioms.csv'),
      fetchJson('https://cdn.jsdelivr.net/gh/lishuang-w/IdiomKB@main/data/en_idiom_meaning.json'),
      fetchJson('https://cdn.jsdelivr.net/gh/anthonyckleung/Travel-Chatbot@master/travel_intents.json'),
    ]);

  const idiomFaMap = new Map();
  for (const entry of [...vahidIdioms1, ...vahidIdioms2, ...vahidIdioms3, ...vahidIllus]) {
    const k = String(entry.EnglishWord ?? '').trim().toLowerCase();
    const { fa, en } = splitEnglishAndPersian(entry.Meanings);
    if (!k) continue;
    const prev = idiomFaMap.get(k) ?? { fa: [], en: [] };
    fa.forEach((x) => { if (!prev.fa.includes(x) && prev.fa.length < 3) prev.fa.push(x); });
    en.forEach((x) => { if (!prev.en.includes(x) && prev.en.length < 2) prev.en.push(x); });
    idiomFaMap.set(k, prev);
  }

  const idiomKbMap = new Map();
  for (const row of Array.isArray(idiomKb) ? idiomKb : []) {
    if (!row?.idiom || !row?.en_meaning) continue;
    const k = String(row.idiom).trim().toLowerCase();
    if (!idiomKbMap.has(k)) idiomKbMap.set(k, String(row.en_meaning).trim());
  }

  // Unit 1: Travel & Airport
  const travelItems = [];
  const travelSeen = new Set();
  for (const intent of travelJson?.intents ?? []) {
    const tag = String(intent.tag ?? '').replace(/[_-]/g, ' ');
    const pattern = (intent.patterns ?? []).find((p) => p.trim().length > 5 && p.trim().length < 80);
    const response = (intent.responses ?? [])[0] ?? '';
    if (pattern && !travelSeen.has(pattern.toLowerCase())) {
      travelSeen.add(pattern.toLowerCase());
      travelItems.push({
        en: pattern.trim(),
        pron: 'travel phrase',
        desc: response ? `Category: ${tag}. Typical reply: "${response}"` : `Travel category: ${tag}`,
        exam: '',
        fa: '',
        image: '',
        sound: '',
      });
    }
  }
  const travelKeywords = /\b(travel|flight|airport|plane|ticket|hotel|luggage|baggage|trip|journey|road|board|aboard|sail|ship|train|bus|cab|taxi|map|passport|arrive|depart|destination|tour|vacation|holiday)\b/i;
  for (const entry of vahidAviation) {
    const w = String(entry.EnglishWord ?? '').trim();
    const { fa } = splitEnglishAndPersian(entry.Meanings);
    if (!w || fa.length === 0 || !CLEAN_LATIN.test(w)) continue;
    if (travelKeywords.test(w) && !travelSeen.has(w.toLowerCase()) && travelItems.length < 80) {
      travelSeen.add(w.toLowerCase());
      travelItems.push({
        en: w,
        pron: 'aviation / travel',
        desc: idiomKbMap.get(w.toLowerCase()) || 'Common travel & aviation expression.',
        exam: '',
        fa: fa.slice(0, 3).join('، '),
        image: '',
        sound: '',
      });
    }
  }
  for (const row of Array.isArray(idiomKb) ? idiomKb : []) {
    if (travelItems.length >= 100) break;
    const w = String(row.idiom ?? '').trim();
    const m = String(row.en_meaning ?? '').trim();
    if (!w || !m || !CLEAN_LATIN.test(w)) continue;
    if ((travelKeywords.test(w) || travelKeywords.test(m)) && !travelSeen.has(w.toLowerCase())) {
      travelSeen.add(w.toLowerCase());
      travelItems.push({
        en: w,
        pron: 'travel idiom',
        desc: m,
        exam: '',
        fa: (idiomFaMap.get(w.toLowerCase())?.fa ?? []).join('، '),
        image: '',
        sound: '',
      });
    }
  }

  // Unit 2: Movies, Cinema & Dialogue
  const cinemaItems = [];
  const cinemaSeen = new Set();
  for (const entry of vahidCinema1) {
    if (cinemaItems.length >= 90) break;
    const w = String(entry.EnglishWord ?? '').trim();
    const { fa } = splitEnglishAndPersian(entry.Meanings);
    if (!w || fa.length === 0 || !CLEAN_LATIN.test(w) || w.includes('- wind')) continue;
    if (!cinemaSeen.has(w.toLowerCase())) {
      cinemaSeen.add(w.toLowerCase());
      cinemaItems.push({
        en: w,
        pron: 'cinema & film',
        desc: idiomKbMap.get(w.toLowerCase()) || `Film & cinema expression (${fa[0]})`,
        exam: '',
        fa: fa.slice(0, 3).join('، '),
        image: '',
        sound: '',
      });
    }
  }

  // Unit 3: Chat Slang & Casual Speech
  const slangItems = [];
  const slangSeen = new Set();
  for (const entry of vahidSlang) {
    const w = String(entry.EnglishWord ?? '').trim();
    const { fa, en } = splitEnglishAndPersian(entry.Meanings);
    if (!w || (fa.length === 0 && en.length === 0) || slangSeen.has(w.toLowerCase())) continue;
    slangSeen.add(w.toLowerCase());
    slangItems.push({
      en: w,
      pron: 'slang',
      desc: en.join(' — ') || 'Informal chat & everyday abbreviation.',
      exam: '',
      fa: fa.slice(0, 3).join('، '),
      image: '',
      sound: '',
    });
  }

  // Unit 4: Illustrated Idioms & Proverbs (with both EN & FA)
  const proverbItems = [];
  const proverbSeen = new Set();
  for (const entry of vahidIllus) {
    const w = String(entry.EnglishWord ?? '').trim();
    const { fa, en } = splitEnglishAndPersian(entry.Meanings);
    if (!w || fa.length === 0 || !CLEAN_LATIN.test(w) || w.length < 3 || proverbSeen.has(w.toLowerCase())) continue;
    proverbSeen.add(w.toLowerCase());
    proverbItems.push({
      en: w,
      pron: 'proverb / idiom',
      desc: en[0] || idiomKbMap.get(w.toLowerCase()) || 'Common English proverb or figurative expression.',
      exam: '',
      fa: fa.slice(0, 3).join('، '),
      image: '',
      sound: '',
    });
  }

  // Unit 5+: Popular English Idioms (baiango + VahidN idioms + IdiomKB)
  const popularIdioms = [];
  const popularSeen = new Set([...travelSeen, ...cinemaSeen, ...slangSeen, ...proverbSeen]);
  for (const line of baiangoCsv.split('\n')) {
    const match = /^"?\{([^}]+)\}>>\{([^}]+)\}"?/.exec(line.trim());
    if (!match) continue;
    const idiom = match[1].trim();
    const def = match[2].trim();
    const k = idiom.toLowerCase();
    if (!idiom || !def || popularSeen.has(k)) continue;
    popularSeen.add(k);
    const vahidMatch = idiomFaMap.get(k);
    popularIdioms.push({
      en: idiom,
      pron: 'idiom',
      desc: def,
      exam: '',
      fa: (vahidMatch?.fa ?? []).join('، '),
      image: '',
      sound: '',
    });
  }
  for (const entry of [...vahidIdioms1, ...vahidIdioms2, ...vahidIdioms3]) {
    if (popularIdioms.length >= 900) break;
    const w = String(entry.EnglishWord ?? '').trim();
    const k = w.toLowerCase();
    const { fa } = splitEnglishAndPersian(entry.Meanings);
    if (!w || fa.length === 0 || !CLEAN_LATIN.test(w) || popularSeen.has(k) || w.split(/\s+/).length < 2) continue;
    popularSeen.add(k);
    popularIdioms.push({
      en: w,
      pron: 'idiom',
      desc: idiomKbMap.get(k) || 'English idiomatic expression.',
      exam: '',
      fa: fa.slice(0, 3).join('، '),
      image: '',
      sound: '',
    });
  }

  const idiomUnits = [
    { en: 'Travel & Airport', image: '', wordlist: travelItems },
    { en: 'Movies & Cinema', image: '', wordlist: cinemaItems },
    { en: 'Chat Slang & Everyday Talk', image: '', wordlist: slangItems.slice(0, 120) },
    ...chunk(proverbItems.slice(0, 160), 40).map((wl, i) => ({ en: `Proverbs & Sayings — ${i + 1}`, image: '', wordlist: wl })),
    ...chunk(popularIdioms, 50).map((wl, i) => ({ en: `Common Idioms — Set ${i + 1}`, image: '', wordlist: wl })),
  ].filter((u) => u.wordlist.length > 0);
  await writeJson('packs/idioms/data.json', { flashcard: idiomUnits });

  console.log('4/6 Building Everyday Sentences & Quotes pack...');
  const [vahidLearnEn, quotesJson] = await Promise.all([
    fetchVahidDict('learn-english'),
    fetchJson('https://cdn.jsdelivr.net/gh/JamesFT/Database-Quotes-JSON@master/quotes.json'),
  ]);

  const dailySentences = [];
  const sentSeen = new Set();
  for (const entry of vahidLearnEn) {
    if (dailySentences.length >= 360) break;
    const w = String(entry.EnglishWord ?? '').trim();
    const { fa } = splitEnglishAndPersian(entry.Meanings);
    if (!w || fa.length === 0 || w.length < 8 || w.length > 110 || sentSeen.has(w.toLowerCase())) continue;
    sentSeen.add(w.toLowerCase());
    dailySentences.push({
      en: w,
      pron: 'daily sentence',
      desc: fa.slice(0, 2).join(' — '),
      exam: '',
      fa: fa.slice(0, 2).join('، '),
      image: '',
      sound: '',
    });
  }
  const shortQuotes = [];
  for (const q of Array.isArray(quotesJson) ? quotesJson : []) {
    if (shortQuotes.length >= 80) break;
    const text = String(q?.quoteText ?? '').trim();
    const author = String(q?.quoteAuthor ?? '').trim() || 'Unknown';
    if (!text || text.length < 15 || text.length > 105 || sentSeen.has(text.toLowerCase())) continue;
    sentSeen.add(text.toLowerCase());
    shortQuotes.push({
      en: text,
      pron: `quote — ${author}`,
      desc: `Famous quote by ${author}`,
      exam: '',
      fa: '',
      image: '',
      sound: '',
    });
  }
  const sentenceUnits = [
    ...chunk(dailySentences, 45).map((wl, i) => ({ en: `Everyday Sentences — Set ${i + 1}`, image: '', wordlist: wl })),
    ...chunk(shortQuotes, 40).map((wl, i) => ({ en: `Notable Quotes — Set ${i + 1}`, image: '', wordlist: wl })),
  ].filter((u) => u.wordlist.length > 0);
  await writeJson('packs/sentences/data.json', { flashcard: sentenceUnits });

  console.log('5/6 Downloading curated FairytaleQA stories & comprehension questions...');
  const storyMetaCsv = await fetchText('https://cdn.jsdelivr.net/gh/uci-edu/FairytaleQAData@main/story_meta.csv');
  const storyMeta = csvToObjects(storyMetaCsv)
    .filter((row) => row.filename && Number(row.words) >= 220 && Number(row.words) <= 1800 && Number(row.questions) >= 5);

  const beginners = storyMeta.filter((s) => Number(s.words) <= 650).slice(0, 15);
  const intermediates = storyMeta.filter((s) => Number(s.words) > 650 && Number(s.words) <= 1150).slice(0, 15);
  const advanceds = storyMeta.filter((s) => Number(s.words) > 1150).slice(0, 15);
  const selectedStories = [...beginners, ...intermediates, ...advanceds];

  const storiesIndex = [];
  await mapPool(selectedStories, 5, async (meta) => {
    const split = meta.split || 'train';
    const slug = meta.filename;
    try {
      const [storyCsv, qCsv] = await Promise.all([
        fetchText(`https://cdn.jsdelivr.net/gh/uci-edu/FairytaleQAData@main/data-by-train-split/section-stories/${split}/${slug}-story.csv`),
        fetchText(`https://cdn.jsdelivr.net/gh/uci-edu/FairytaleQAData@main/data-by-train-split/questions/${split}/${slug}-questions.csv`),
      ]);
      const sectionsRaw = csvToObjects(storyCsv);
      const questionsRaw = csvToObjects(qCsv);
      const sections = sectionsRaw.map((sec, idx) => {
        const text = sec.text || '';
        const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
        return {
          index: Number(sec.section) || idx + 1,
          text,
          paragraphs: paragraphs.length > 0 ? paragraphs : [text],
        };
      });
      const questions = questionsRaw.map((q, idx) => {
        const answers = [q.answer1, q.answer2, q.answer3, q.answer4, q.answer5, q.answer6]
          .map((a) => (a ?? '').trim())
          .filter(Boolean);
        return {
          id: Number(q.question_id) || idx + 1,
          sectionIndex: Number(q.cor_section) || 1,
          attribute: q.attribute1 || 'comprehension',
          question: q.question || '',
          answers: [...new Set(answers)],
        };
      }).filter((q) => q.question && q.answers.length > 0);

      // Build story-local glossary from dictionary entries for words in the story
      const storyWords = new Set(
        sections.map((s) => s.text.toLowerCase()).join(' ').match(/[a-z]{4,}/g) ?? [],
      );
      const glossary = [];
      for (const w of storyWords) {
        if (glossary.length >= 40) break;
        const dictEntry = dictByWord.get(w);
        const fa = dictEntry?.fa ?? enFaMap.get(w);
        if (fa && fa.length > 0) {
          glossary.push({
            word: dictEntry?.w ?? w,
            ipa: dictEntry?.ipa ?? ipaMap.get(w) ?? '',
            pos: dictEntry?.pos ?? '',
            def: dictEntry?.def ?? '',
            fa: fa.slice(0, 3).join('، '),
          });
        }
      }

      const wordCount = Number(meta.words) || 500;
      const level = wordCount <= 650 ? 'beginner' : wordCount <= 1150 ? 'intermediate' : 'advanced';
      const firstPara = sections[0]?.paragraphs[0] ?? '';
      const excerpt = firstPara.length > 150 ? `${firstPara.slice(0, 147)}...` : firstPara;
      const storyObj = {
        id: slug,
        title: titleCase(slug),
        origin: titleCase(meta.origin || 'folk-tale'),
        level,
        wordCount,
        readingMinutes: Math.max(2, Math.round(wordCount / 140)),
        sections,
        questions,
        glossary,
      };
      await writeJson(`stories/${slug}.json`, storyObj);
      storiesIndex.push({
        id: slug,
        title: storyObj.title,
        origin: storyObj.origin,
        level,
        wordCount,
        readingMinutes: storyObj.readingMinutes,
        sectionCount: sections.length,
        questionCount: questions.length,
        excerpt,
        path: `data/stories/${slug}.json`,
      });
    } catch (error) {
      console.warn(`Skipped story ${slug}:`, error.message);
    }
  });
  storiesIndex.sort((a, b) => a.wordCount - b.wordCount);
  await writeJson('stories/index.json', storiesIndex);

  console.log('6/6 Building compact English-Persian Dictionary...');
  for (const [key, fa] of enFaMap) {
    if (dictByWord.has(key)) continue;
    if (dictByWord.size >= 18000) break;
    if (key.includes(' ') || key.length < 2) continue;
    const ipa = ipaMap.get(key) ?? '';
    dictByWord.set(key, {
      w: key,
      fa,
      ...(ipa ? { ipa } : {}),
    });
  }
  const dictArray = [...dictByWord.values()].sort((a, b) => a.w.localeCompare(b.w));
  await writeJson('dictionary/en-fa.json', dictArray);

  console.log('Done!', {
    oxfordWords: oxfordWords.length,
    collocations: Math.min(collocationItems.length, 1200),
    idiomUnits: idiomUnits.length,
    idiomItems: idiomUnits.reduce((s, u) => s + u.wordlist.length, 0),
    sentenceItems: sentenceUnits.reduce((s, u) => s + u.wordlist.length, 0),
    stories: storiesIndex.length,
    dictionaryEntries: dictArray.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
