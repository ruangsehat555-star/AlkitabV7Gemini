const BOOK_SLUGS = {
  "kejadian": ["kejadian", "kej"],
  "keluaran": ["keluaran", "kel"],
  "imamat": ["imamat", "im"],
  "bilangan": ["bilangan", "bil"],
  "ulangan": ["ulangan", "ul"],
  "yosua": ["yosua", "yos"],
  "hakim-hakim": ["hakim-hakim", "hakim", "hak"],
  "rut": ["rut"],
  "1 samuel": ["1-samuel", "1samuel", "1-sam", "1sam"],
  "2 samuel": ["2-samuel", "2samuel", "2-sam", "2sam"],
  "1 raja-raja": ["1-raja-raja", "1raja-raja", "1-raj", "1raj"],
  "2 raja-raja": ["2-raja-raja", "2raja-raja", "2-raj", "2raj"],
  "1 tawarikh": ["1-tawarikh", "1tawarikh", "1-taw", "1taw"],
  "2 tawarikh": ["2-tawarikh", "2tawarikh", "2-taw", "2taw"],
  "ezra": ["ezra", "ezr"],
  "nehemia": ["nehemia", "neh"],
  "ester": ["ester", "est"],
  "ayub": ["ayub", "ayb"],
  "mazmur": ["mazmur", "mzm"],
  "amsal": ["amsal", "ams"],
  "pengkhotbah": ["pengkhotbah", "pkh"],
  "kidung agung": ["kidung-agung", "kidung", "kid"],
  "yesaya": ["yesaya", "yes"],
  "yeremia": ["yeremia", "yer"],
  "ratapan": ["ratapan", "rat"],
  "yehezkiel": ["yehezkiel", "yeh"],
  "daniel": ["daniel", "dan"],
  "hosea": ["hosea", "hos"],
  "yoel": ["yoel", "yl"],
  "amos": ["amos", "am"],
  "obaja": ["obaja", "ob"],
  "yunus": ["yunus", "yun"],
  "mikha": ["mikha", "mi"],
  "nahum": ["nahum", "nah"],
  "habakuk": ["habakuk", "hab"],
  "zefanya": ["zefanya", "zef"],
  "hagai": ["hagai", "hag"],
  "zakharia": ["zakharia", "za"],
  "maleakhi": ["maleakhi", "mal"],
  "matius": ["matius", "mat"],
  "markus": ["markus", "mrk"],
  "lukas": ["lukas", "luk"],
  "yohanes": ["yohanes", "yoh"],
  "kisah para rasul": ["kisah-para-rasul", "kisah", "kis"],
  "roma": ["roma", "rm"],
  "1 korintus": ["1-korintus", "1korintus", "1-kor", "1kor"],
  "2 korintus": ["2-korintus", "2korintus", "2-kor", "2kor"],
  "galatia": ["galatia", "gal"],
  "efesus": ["efesus", "ef"],
  "filipi": ["filipi", "flp"],
  "kolose": ["kolose", "kol"],
  "1 tesalonika": ["1-tesalonika", "1tesalonika", "1-tes", "1tes"],
  "2 tesalonika": ["2-tesalonika", "2tesalonika", "2-tes", "2tes"],
  "1 timotius": ["1-timotius", "1timotius", "1-tim", "1tim"],
  "2 timotius": ["2-timotius", "2timotius", "2-tim", "2tim"],
  "titus": ["titus", "tit"],
  "filemon": ["filemon", "flm"],
  "ibrani": ["ibrani", "ibr"],
  "yakobus": ["yakobus", "yak"],
  "1 petrus": ["1-petrus", "1petrus", "1-ptr", "1ptr"],
  "2 petrus": ["2-petrus", "2petrus", "2-ptr", "2ptr"],
  "1 yohanes": ["1-yohanes", "1yohanes", "1-yoh", "1yoh"],
  "2 yohanes": ["2-yohanes", "2yohanes", "2-yoh", "2yoh"],
  "3 yohanes": ["3-yohanes", "3yohanes", "3-yoh", "3yoh"],
  "yudas": ["yudas", "yud"],
  "wahyu": ["wahyu", "why"]
};

function extractVerses(payload) {
  if (!payload || typeof payload !== "object") return null;
  const candidates = [
    payload.data && payload.data.verses,
    payload.data && payload.data.ayat,
    Array.isArray(payload.data) ? payload.data : null,
    payload.verses,
    payload.ayat
  ];

  for (const list of candidates) {
    if (Array.isArray(list) && list.length > 0) {
      return list.map((item, i) => ({
        ayat: item.verse_number ?? item.verse ?? item.ayat ?? item.number ?? (i + 1),
        firman: item.text ?? item.firman ?? item.teks ?? item.content ?? ""
      }));
    }
  }
  return null;
}

export default async function handler(req, res) {
  const apiKey = process.env.ALKITAB_API_KEY || process.env.API_INDONESIA_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Environment variable ALKITAB_API_KEY belum diatur di Vercel."
    });
  }

  const kitabRaw = String((req.query && req.query.kitab) || "Yohanes").trim();
  const pasal = String((req.query && req.query.pasal) || "3").trim();
  const baseUrl = (process.env.ALKITAB_API_URL || "https://use.apiindonesia.id/api/v1/alkitab").replace(/\/+$/, "");

  const lower = kitabRaw.toLowerCase();
  const bookCandidates = BOOK_SLUGS[lower] || [lower.replace(/\s+/g, "-"), kitabRaw];

  const urlsToTry = [];
  for (const book of bookCandidates) {
    const b = encodeURIComponent(book);
    const p = encodeURIComponent(pasal);
    urlsToTry.push(
      `${baseUrl}/books/${b}/${p}`,
      `${baseUrl}/books/${b}/chapters/${p}`,
      `${baseUrl}/books/${b}/chapter/${p}`,
      `${baseUrl}/books/${b}/verses/${p}`
    );
  }

  const attempts = [];

  try {
    for (const url of urlsToTry) {
      const upstream = await fetch(url, {
        headers: {
          "Accept": "application/json",
          "x-api-key": apiKey
        }
      });

      const text = await upstream.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (_) {}

      attempts.push(`${upstream.status} ${url}`);

      if (upstream.ok) {
        const verses = extractVerses(json);
        if (verses) {
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.status(200).json({ data: verses });
        }
        if (json) {
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.status(200).json(json);
        }
      }
    }

    return res.status(404).json({
      error: `Tidak ada path pasal yang cocok (${attempts.slice(0, 4).join(" | ")})`
    });
  } catch (err) {
    return res.status(502).json({
      error: `Gagal terhubung ke API Alkitab: ${err && err.message ? err.message : "Network error"}`
    });
  }
}
