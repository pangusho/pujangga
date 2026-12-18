/*
 * Morphology-aware Indonesian/Malay -> Pujangga transliterator.
 *
 * Outputs canonical Pujangga keyboard sequences (f/v before vowels [iuzeo],
 * `;` modifier after f/v and vowels), matching documentation.html.
 *
 * Manual override hints supported inline:
 *   - \u00e9 / \u00e8 : force front vowel (`z`)
 *   - ' / \u2019 : explicit glottal stop (`a` / `af`)
 *   - \     : force syllable/digraph break (e.g. `n\g`, `ma\na`)
 *
 * Expects `window.PujanggaTransliterateDict` (from transliterate_dict.js) in
 * browsers, or `./transliterate_dict.js` in CommonJS/Node.
 */
(function (root) {
	'use strict';

	var cachedDict = null;

	function decodeFrontCoded(str) {
		var out = [];
		if (!str) return out;
		var parts = str.split(' ');
		var prev = '';
		for (var i = 0; i < parts.length; i++) {
			var tok = parts[i];
			if (!tok) continue;
			var code = tok.charCodeAt(0);
			var k = code >= 65 ? (code - 55) : (code - 48);
			var w = prev.slice(0, k) + tok.slice(1);
			out.push(w);
			prev = w;
		}
		return out;
	}

	function loadDict(raw) {
		if (!raw) {
			return {
				eFront: new Map(),
				vRoots: new Set(),
				kRoots: new Set(),
				bptV: new Set(),
				diV: new Set(),
				aiRoots: new Set(),
				aRoots: new Set(),
				erRoots: new Set(),
				diphInt: new Set(),
				nonDiph: new Set(),
				preferK: new Set(),
				ngNonSuf: new Set(),
				acronyms: new Set(),
				irreg: Object.create(null),
			};
		}
		var eFront = new Map();
		var eList = decodeFrontCoded(raw.eFront);
		for (var i = 0; i < eList.length; i++) {
			var pat = eList[i].replace(/E/g, '\u00e9');
			eFront.set(pat.replace(/\u00e9/g, 'e'), pat);
		}
		var toSet = function (s) { return new Set(s ? s.split(' ') : []); };
		return {
			eFront: eFront,
			vRoots: new Set(decodeFrontCoded(raw.vRoots)),
			kRoots: new Set(decodeFrontCoded(raw.kRoots)),
			bptV: new Set(decodeFrontCoded(raw.bptV)),
			diV: new Set(decodeFrontCoded(raw.diV)),
			aiRoots: new Set(decodeFrontCoded(raw.aiRoots)),
			aRoots: new Set(decodeFrontCoded(raw.aRoots)),
			erRoots: new Set(decodeFrontCoded(raw.erRoots)),
			diphInt: new Set(decodeFrontCoded(raw.diphInt)),
			nonDiph: toSet(raw.nonDiph),
			preferK: toSet(raw.preferK),
			ngNonSuf: toSet(raw.ngNonSuf),
			acronyms: toSet(raw.acronyms),
			irreg: raw.irreg || Object.create(null),
		};
	}

	function getDict() {
		if (cachedDict) return cachedDict;
		var raw = root.PujanggaTransliterateDict;
		if (!raw && typeof require === 'function') {
			try { raw = require('./transliterate_dict.js'); } catch (e) { raw = null; }
		}
		cachedDict = loadDict(raw);
		return cachedDict;
	}

	var VOWELS = new Set(['a', 'e', '\u00e9', '\u00e8', '\u00ea', 'i', 'o', 'u']);
	var CONSONANTS = new Set([
		'b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n',
		'p', 'q', 'r', 's', 't', 'v', 'w', 'x', 'y', 'z', "'", '\u2019',
	]);
	var ASP_STEMS = new Set(['b', 'd', 'g', 'k', 't']);
	var AFTER_M = new Set(['b', 'f', 'p', 'v']);
	var AFTER_N = new Set(['c', 'd', 'j', 't', 'z', 'k']);
	var AFTER_NG = new Set(['g', 'h', 'k', 'l', 'r', 's', "'", '\u2019']);

	// Short guard lists so clitics/suffixes are not stripped from base roots.
	var PUN_ROOTS = new Set([
		'ampun', 'himpun', 'rumpun', 'jepun', 'harpun', 'nipun', 'tempun',
		'pengampun', 'berhimpun', 'perhimpun', 'menghimpun',
	]);
	var LAH_ROOTS = new Set([
		'adalah', 'allah', 'belah', 'celah', 'dalah', 'falah', 'ialah', 'julah',
		'kalah', 'lelah', 'malah', 'masalah', 'olah', 'palah', 'salah', 'sekolah',
		'sebelah', 'seolah', 'telah', 'ulah', 'walah', 'silah', 'tilah', 'bilah',
		'kuliah', 'jumlah', 'majalah', 'risalah', 'makalah', 'kafilah', 'musalah',
		'muamalah', 'muqabalah', 'fatwa', 'bismillah', 'insyaallah', 'masyaallah',
		'alhamdulillah', 'rasulullah', 'setelah', 'bersalah', 'menyalah', 'mengalah',
		'mengolah', 'bersekolah', 'membelah', 'bermasalah', 'berulah',
	]);
	var KAH_ROOTS = new Set([
		'akah', 'barakah', 'berkah', 'cakah', 'dekah', 'engkah', 'fakah', 'gakah',
		'hakah', 'ingkah', 'jakah', 'kakah', 'lekah', 'makah', 'mekah', 'nikah',
		'pekah', 'rekah', 'sakah', 'sekah', 'serakah', 'sirkah', 'syirkah',
		'takah', 'tekah', 'tingkah', 'tongkah', 'ukah', 'wakah', 'sedekah',
		'bangkah', 'bingkah', 'bongkah', 'langkah', 'jangkah', 'alangkah',
		'bahkan', 'menikah', 'merekah', 'melangkah',
	]);
	var TAH_ROOTS = new Set([
		'antah', 'bantah', 'batah', 'betah', 'butah', 'catah', 'entah', 'fatah',
		'getah', 'jatah', 'ketah', 'latah', 'lintah', 'luntah', 'mentah', 'muntah',
		'patah', 'perintah', 'pemerintah', 'petah', 'ratah', 'retah', 'santah',
		'satah', 'setah', 'tatah', 'titah', 'utah', 'watas', 'membantah', 'mematah',
		'memerintah', 'bertitah', 'terpatah',
	]);
	var NYA_ROOTS = new Set([
		'hanya', 'tanya', 'punya', 'nyonya', 'bertanya', 'menanya', 'mempunyai',
		'dipunyai', 'ditanya', 'setanya', 'kepunyaan', 'senyawa',
	]);
	var KU_ROOTS = new Set([
		'aku', 'baku', 'beku', 'buku', 'cuku', 'daku', 'duku', 'kaku', 'kuku',
		'laku', 'liku', 'luku', 'paku', 'raku', 'saku', 'siku', 'suku', 'tuku',
		'tekuku', 'pelaku', 'berlaku', 'selaku', 'melaku', 'perilaku', 'mengaku',
		'memaku', 'membeku', 'membaku', 'terpaku', 'bangku', 'pangku', 'tungku',
		'tengku', 'tuangku', 'terungku', 'sekutu', 'liku', 'berliku',
	]);
	var MU_ROOTS = new Set([
		'amu', 'jamu', 'jemu', 'kamu', 'ramu', 'semu', 'tamu', 'temu', 'ilmu',
		'bertemu', 'ketemu', 'penemu', 'berilmu', 'menjamu', 'meramu', 'bertamu',
	]);
	var KAN_ROOTS = new Set([
		'akan', 'bahkan', 'bukan', 'dekan', 'dikan', 'dukan', 'ikan', 'lakan',
		'langkan', 'makan', 'majikan', 'pakan', 'pasukan', 'pekan', 'plangkan',
		'rakan', 'rekan', 'sakan', 'sangkan', 'seakan', 'sedangkan', 'sekan',
		'sukan', 'sungkan', 'tekan', 'menekan', 'memakan', 'tertekan', 'termakan',
		'melainkan', 'terkemuka', 'kerusakan', 'kebijakan',
	]);
	var AN_ROOTS = new Set([
		'badan', 'bahan', 'bahkan', 'balikan', 'bukan', 'bulan', 'cawan', 'dekan',
		'delapan', 'depan', 'dewan', 'doyan', 'dukun', 'hewan', 'hujan', 'hutan',
		'ikan', 'iklan', 'iman', 'insan', 'intan', 'izin', 'jalan', 'jangan',
		'kapan', 'kanan', 'kawan', 'kemudian', 'keran', 'kesan', 'komandan',
		'koran', 'korban', 'kuman', 'kurban', 'lahan', 'laman', 'lawan', 'lebaran',
		'lengan', 'lisan', 'macan', 'makan', 'malam', 'mapan', 'medan', 'mertua',
		'nyaman', 'organ', 'paman', 'papan', 'pekan', 'pelan', 'pelayan', 'peran',
		'pesan', 'plan', 'puan', 'rawan', 'rekan', 'ringan', 'roman', 'rotan',
		'saran', 'sekalian', 'sembilan', 'setan', 'setiawan', 'simpan', 'slogan',
		'sopan', 'sultan', 'syaitan', 'tahan', 'taman', 'tampan', 'tangan', 'tekan',
		'teman', 'tuan', 'tuhan', 'wajan', 'zaman', 'relawan', 'wartawan',
		'karyawan', 'ilmuwan', 'negarawan', 'cendekiawan', 'bangsawan', 'hartawan',
		'dermawan', 'budayawan', 'usahawan', 'sukarelawan', 'sejarawan', 'rohaniwan',
		'perempuan', 'ketentuan', 'keturunan', 'persaudaraan',
	]);
	var I_ROOTS = new Set([
		'abadi', 'abdi', 'ahli', 'aksi', 'ali', 'api', 'arti', 'asasi', 'asli',
		'bagi', 'bakti', 'bali', 'banci', 'bani', 'bari', 'basi', 'bayi', 'beli',
		'benci', 'beri', 'besi', 'bini', 'budi', 'bukit', 'bukti', 'bumi', 'bunyi',
		'cari', 'ciri', 'cuci', 'curi', 'cuti', 'dahi', 'daki', 'dami', 'dari',
		'dasi', 'demi', 'dengki', 'dewi', 'dini', 'diri', 'duri', 'gaji', 'gali',
		'ganti', 'gigi', 'gili', 'gizi', 'gusi', 'haji', 'hati', 'henti', 'ini',
		'inti', 'isi', 'istri', 'isteri', 'jadi', 'jahi', 'janji', 'jari', 'jati',
		'judi', 'kaki', 'kali', 'kami', 'kanci', 'kanti', 'kasi', 'keji', 'keki',
		'kembali', 'kini', 'kiri', 'komisi', 'kondisi', 'konsumsi', 'koreksi',
		'korupsi', 'kunci', 'kursi', 'lagi', 'laki', 'lali', 'lari', 'lobi',
		'mari', 'mati', 'menteri', 'mesti', 'mimpi', 'murni', 'nadi', 'nanti',
		'nasi', 'negeri', 'nyanyi', 'nyeri', 'padi', 'pagi', 'panci', 'panji',
		'pasti', 'pati', 'peri', 'pergi', 'peti', 'pipi', 'polisi', 'porsi',
		'posisi', 'potensi', 'pribadi', 'provinsi', 'puisi', 'puji', 'puri',
		'putri', 'ragi', 'rapi', 'resmi', 'ri', 'roti', 'rugi', 'saksi', 'sakti',
		'sapi', 'sari', 'sate', 'sawi', 'segi', 'seksi', 'seni', 'sepi', 'seri',
		'sisi', 'suami', 'suci', 'sudi', 'sunyi', 'tadi', 'tahi', 'tali', 'tani',
		'tapi', 'tari', 'teli', 'tepi', 'tetapi', 'tinggi', 'titi', 'topi', 'tuli',
		'wali', 'wangi', 'wasi', 'wiraswasta', 'yakni',
	]);

	function countVowels(s) {
		var n = 0;
		for (var i = 0; i < s.length; i++) {
			if (VOWELS.has(s[i])) n++;
		}
		return n;
	}

	function stripAccents(s) {
		return s.replace(/[\u00e9\u00e8\u00ea]/g, 'e');
	}

	function isKnownRoot(plain, dict) {
		if (!plain || plain.length < 2) return false;
		return (
			dict.irreg[plain] !== undefined ||
			dict.eFront.has(plain) ||
			dict.vRoots.has(plain) ||
			dict.kRoots.has(plain) ||
			dict.aRoots.has(plain) ||
			dict.aiRoots.has(plain) ||
			dict.erRoots.has(plain) ||
			dict.bptV.has(plain) ||
			dict.diV.has(plain) ||
			dict.diphInt.has(plain)
		);
	}

	// Apply eFront accent pattern to a single morpheme unless user already typed \u00e9/\u00e8.
	function applyAccent(seg, hasManualAccent, dict) {
		if (hasManualAccent || seg.indexOf('e') === -1) return seg;
		var plain = stripAccents(seg);
		var pat = dict.eFront.get(plain);
		return pat || seg;
	}

	// Encode a single morpheme into canonical Pujangga keystrokes:
	//   stem + (f|v)? + (i|u|z|o|e)? + ';'?
	function encodeMorpheme(seg, opts, dict) {
		opts = opts || {};
		var plain = stripAccents(seg);
		if (!opts.skipIrreg && !opts.hasManualAccent && dict.irreg[plain] !== undefined) {
			return dict.irreg[plain];
		}
		var s = applyAccent(seg, !!opts.hasManualAccent, dict);
		var isDiphInt = dict.diphInt.has(plain);
		var isNonDiph = dict.nonDiph.has(plain);
		var clusters = [];

		var pushCons = function (stem, mod) {
			clusters.push({ stem: stem, fv: '', v: '', mod: mod || '' });
		};
		var ensureNasalHost = function () {
			if (clusters.length === 0) {
				pushCons(',', '');
			}
			clusters[clusters.length - 1].fv = 'v';
		};

		var i = 0;
		// Optional injected initial consonant (e.g. 'q' for meng- k-elision).
		if (opts.leadingStem) {
			pushCons(opts.leadingStem, '');
		}

		while (i < s.length) {
			var c = s[i];
			var prev = i > 0 ? s[i - 1] : null;
			var next = i + 1 < s.length ? s[i + 1] : null;
			var next2 = i + 2 < s.length ? s[i + 2] : null;

			if (VOWELS.has(c)) {
				// Insert vowel carrier unless immediately preceded by a consonant or leadingStem.
				var afterLeading = (i === 0 && opts.leadingStem);
				if (!afterLeading) {
					if (prev === 'i' || prev === '\u00e9' || prev === '\u00e8') {
						pushCons('y', '');
					} else if (prev === 'u' || prev === 'o') {
						pushCons('w', '');
					} else if (!CONSONANTS.has(prev)) {
						pushCons('a', '');
					}
				}
				var cur = clusters[clusters.length - 1];
				if (c === '\u00e9' || c === '\u00e8') {
					cur.v = 'z';
				} else if (c === '\u00ea') {
					cur.v = 'e';
				} else if (c !== 'a') {
					cur.v = c;
				}

				// Schwa 'er' before a consonant within the SAME morpheme -> `fe`.
				if ((c === 'e' || c === '\u00ea') && next === 'r' && next2 !== null && CONSONANTS.has(next2)) {
					// Never apply `fe` on syllable-final 'er' if caller marked it.
					cur.fv = 'f';
					cur.v = 'e';
					i += 2;
					continue;
				}

				// Diphthongs: ai / oi / au.
				if ((c === 'a' || c === 'o') && next === 'i') {
					if (next2 === null && !isNonDiph) {
						pushCons('y', '');
						clusters[clusters.length - 1].fv = 'f';
						i += 2;
						continue;
					}
					if (next2 !== null && VOWELS.has(next2) && c === 'a') {
						// e.g. pakaian -> p a k a i a n -> pkynf (skip 'i'; next iteration inserts 'y')
						i += 2;
						continue;
					}
					if (next2 !== null && CONSONANTS.has(next2) && isDiphInt) {
						pushCons('y', '');
						clusters[clusters.length - 1].fv = 'f';
						i += 2;
						continue;
					}
				}
				if (c === 'a' && next === 'u') {
					if (next2 === null && !isNonDiph) {
						pushCons('w', '');
						clusters[clusters.length - 1].fv = 'f';
						i += 2;
						continue;
					}
					if (next2 !== null && VOWELS.has(next2)) {
						// e.g. kepulauan -> kepulwnf
						i += 2;
						continue;
					}
					if (next2 !== null && CONSONANTS.has(next2) && isDiphInt) {
						pushCons('w', '');
						clusters[clusters.length - 1].fv = 'f';
						i += 2;
						continue;
					}
				}
				i++;
			} else if (CONSONANTS.has(c)) {
				var wasNasal = false;
				if (ASP_STEMS.has(c) && next === 'h') {
					pushCons(c, ';');
					i++;
				} else if (c === 'f' || c === 'v') {
					pushCons('p', ';');
				} else if (c === 'm' && next !== null && AFTER_M.has(next)) {
					ensureNasalHost();
					wasNasal = true;
				} else if (c === 'n' && next !== null && AFTER_N.has(next)) {
					// Avoid turning `n` in `n` + `k` if it's actually `ng` (handled below).
					ensureNasalHost();
					wasNasal = true;
				} else if (c === 'n' && next === 'g') {
					if (next2 !== null && AFTER_NG.has(next2)) {
						ensureNasalHost();
						wasNasal = true;
					} else {
						pushCons('q', '');
					}
					i++;
				} else if (c === 'n' && next === 'y') {
					pushCons('x', '');
					i++;
				} else if (c === 's' && next === 'y') {
					pushCons('s', ';');
					i++;
				} else if (c === 'q') {
					pushCons('k', '');
				} else if (c === 'x') {
					pushCons('k', '');
					clusters[clusters.length - 1].fv = 'f';
					pushCons('s', '');
				} else if (c === 'z') {
					pushCons('j', ';');
				} else if (c === "'" || c === '\u2019') {
					pushCons('a', '');
				} else {
					pushCons(c, '');
				}

				if (!wasNasal) {
					var after = i + 1 < s.length ? s[i + 1] : null;
					if (after === null || !VOWELS.has(after)) {
						clusters[clusters.length - 1].fv = 'f';
					}
				}
				i++;
			} else {
				clusters.push({ stem: c, fv: '', v: '', mod: '' });
				i++;
			}
		}

		var out = '';
		for (var j = 0; j < clusters.length; j++) {
			var cl = clusters[j];
			out += cl.stem + cl.fv + cl.v + cl.mod;
		}
		return out;
	}

	// Attach a derivational suffix ('an' | 'i' | 'kan') onto an already-encoded stem.
	function attachSuffix(stemPuj, stemPlain, suf, dict) {
		if (suf === 'kan') return stemPuj + 'knf';
		if (suf === 'an') {
			// Diphthong stem: pakaian -> pkynf, kepulauan -> kepulwnf, perdamaian -> pfedmynf.
			if (/(?:ai|oi)$/.test(stemPlain) && !dict.nonDiph.has(stemPlain) && stemPuj.endsWith('yf')) {
				return stemPuj.slice(0, -1) + 'nf';
			}
			if (stemPlain.endsWith('au') && !dict.nonDiph.has(stemPlain) && stemPuj.endsWith('wf')) {
				return stemPuj.slice(0, -1) + 'nf';
			}
			// Ends in modified dead consonant (e.g. f;) -> drop f before ; and add nf.
			if (stemPuj.endsWith('f;')) {
				return stemPuj.slice(0, -2) + ';nf';
			}
			// Ends in dead consonant `f` (including `af`? no, `af` is glottal stop, e.g. tidak -> tidaf).
			if (stemPuj.endsWith('af')) {
				return stemPuj.slice(0, -1) + 'nf';
			}
			if (stemPuj.endsWith('f')) {
				return stemPuj.slice(0, -1) + 'nf';
			}
			var lastV = stemPuj.slice(-1);
			if (lastV === 'i' || lastV === 'z') return stemPuj + 'ynf';
			if (lastV === 'u' || lastV === 'o') return stemPuj + 'wnf';
			// Inherent 'a' (e.g. kerja -> kerjanf, ada -> adanf, manusia -> mnusiyanf).
			return stemPuj + 'anf';
		}
		if (suf === 'i') {
			if (stemPuj.endsWith('f;')) return stemPuj.slice(0, -2) + 'i;';
			if (stemPuj.endsWith('f')) return stemPuj.slice(0, -1) + 'i';
			var lv = stemPuj.slice(-1);
			if (lv === 'u' || lv === 'o') return stemPuj + 'wi';
			if (lv === 'i' || lv === 'z') return stemPuj + 'yi';
			// Inherent 'a': kuasa + -i -> kuwsai, punya + -i -> puxai, kena + -i -> kenai.
			return stemPuj + 'ai';
		}
		return stemPuj + suf;
	}

	function encodeClitic(cl) {
		switch (cl) {
			case 'nya': return 'x';
			case 'lah': return 'lhf';
			case 'kah': return 'khf';
			case 'tah': return 'thf';
			case 'pun': return 'punf';
			case 'ku': return 'ku';
			case 'mu': return 'mu';
			default: return '';
		}
	}

	function stripTrailingClitics(word, hasManualAccent, dict) {
		var cur = word;
		var clitics = [];
		var plain = stripAccents(cur);
		// 1. Particles
		if (plain.length >= 5 && dict.irreg[plain] === undefined && !dict.ngNonSuf.has(plain)) {
			if (plain.endsWith('lah') && !LAH_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				clitics.unshift('lah'); cur = cur.slice(0, -3); plain = stripAccents(cur);
			} else if (plain.endsWith('kah') && !KAH_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				clitics.unshift('kah'); cur = cur.slice(0, -3); plain = stripAccents(cur);
			} else if (plain.endsWith('tah') && !TAH_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				clitics.unshift('tah'); cur = cur.slice(0, -3); plain = stripAccents(cur);
			} else if (plain.endsWith('pun') && !PUN_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				clitics.unshift('pun'); cur = cur.slice(0, -3); plain = stripAccents(cur);
			}
		}
		// 2. Possessives
		if (plain.length >= 5 && dict.irreg[plain] === undefined && !dict.ngNonSuf.has(plain)) {
			if (plain.endsWith('nya') && !NYA_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				clitics.unshift('nya'); cur = cur.slice(0, -3); plain = stripAccents(cur);
			} else if (plain.endsWith('ku') && plain.length >= 5 && !KU_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				// Avoid stripping -ku from prefixed forms of -ku roots (e.g. memangku, membeku).
				var endsKuRoot = /(?:pangku|mangku|bangku|tungku|tengku|tuangku|terungku|laku|beku|baku|paku|saku|siku|suku|kaku|kuku|buku)$/.test(plain);
				var bku = plain.slice(0, -2);
				if (!endsKuRoot && (isKnownRoot(bku, dict) || bku.endsWith('ng') || bku.endsWith('er') || bku.endsWith('an'))) {
					clitics.unshift('ku'); cur = cur.slice(0, -2); plain = stripAccents(cur);
				}
			} else if (plain.endsWith('mu') && plain.length >= 5 && !MU_ROOTS.has(plain) && !isKnownRoot(plain, dict)) {
				var bmu = plain.slice(0, -2);
				if (isKnownRoot(bmu, dict) || bmu.endsWith('ng') || bmu.endsWith('er') || bmu.endsWith('an') || dict.irreg[bmu] !== undefined) {
					clitics.unshift('mu'); cur = cur.slice(0, -2); plain = stripAccents(cur);
				}
			}
		}
		return { core: cur, clitics: clitics };
	}

	// Decide whether `meng`/`peng` + vowel-initial `rest` is `mve`/`pve` + V
	// or `meq`/`peq` (k-elision or `menge-` monosyllabic prefix).
	function encodeMengPengVowel(isPeng, rest, hasManualAccent, dict, depth) {
		var preNasal = isPeng ? 'pve' : 'mve';
		var preQ = isPeng ? 'pe' : 'me';
		var restPlain = stripAccents(rest);

		// Strip possible suffix to inspect the underlying root.
		// Check stripped root BEFORE bare rest when suffix is -an/-kan/-i so
		// nouns like `pengawasan` match `awas` (V) rather than `kawasan` (K).
		var candidates = [];
		if (!isPeng && restPlain.endsWith('kan') && restPlain.length >= 5) {
			candidates.push({ stem: restPlain.slice(0, -3), suf: 'kan' });
		}
		if (restPlain.endsWith('an') && restPlain.length >= 5) {
			candidates.push({ stem: restPlain.slice(0, -2), suf: 'an' });
		}
		if (restPlain.endsWith('i') && restPlain.length >= 4) {
			candidates.push({ stem: restPlain.slice(0, -1), suf: 'i' });
		}
		candidates.push({ stem: restPlain, suf: '' });

		// Check `menge-` / `penge-` + monosyllabic root (e.g. mengesahkan, mengecat).
		var checkIsV = function (st) {
			return dict.vRoots.has(st) || dict.irreg[st] !== undefined || dict.eFront.has(st);
		};
		var checkIsK = function (st) {
			var ks = 'k' + st;
			return dict.kRoots.has(ks) || dict.irreg[ks] !== undefined || dict.eFront.has(ks);
		};

		var mode = null; // 'V' | 'K' | 'MENGE'
		for (var i = 0; i < candidates.length; i++) {
			var st = candidates[i].stem;
			var isV = checkIsV(st);
			var isK = checkIsK(st);
			if (isV && !isK) { mode = 'V'; break; }
			if (isK && !isV) { mode = 'K'; break; }
			if (isV && isK) { mode = dict.preferK.has(st) ? 'K' : 'V'; break; }
		}

		if (mode === null && restPlain.startsWith('e')) {
			for (var j = 0; j < candidates.length; j++) {
				var st2 = candidates[j].stem;
				if (st2.startsWith('e') && st2.length >= 3 && st2.length <= 5) {
					var mono = st2.slice(1);
					if (!VOWELS.has(mono[0]) && countVowels(mono) === 1) {
						mode = 'MENGE';
						break;
					}
				}
			}
		}

		if (mode === 'MENGE') {
			return preQ + 'qe' + encodeCore(rest.slice(1), hasManualAccent, dict, depth + 1, isPeng);
		}
		if (mode === 'K') {
			var kRaw = 'k' + rest;
			var kEncoded = encodeCore(kRaw, hasManualAccent, dict, depth + 1, isPeng);
			if (kEncoded.startsWith('k')) {
				return preQ + 'q' + kEncoded.slice(1);
			}
			return preQ + encodeMorpheme(rest, { hasManualAccent: hasManualAccent, leadingStem: 'q' }, dict);
		}
		// Default 'V': `mve`/`pve` + vowel-initial stem.
		return preNasal + encodeCore(rest, hasManualAccent, dict, depth + 1, isPeng);
	}

	// Prefix table (longest first).
	var PREFIXES = [
		['ketidak', 'ketidaf', 'ketidak'],
		['memper', 'mvepfe', 'bpt'],
		['diper', 'dipfe', 'bpt'],
		['terper', 'tfepfe', 'bpt'],
		['keber', 'kebfe', 'bpt'],
		['keper', 'kepfe', 'bpt'],
		['keter', 'ketfe', 'bpt'],
		['seper', 'sepfe', 'bpt'],
		['seber', 'sebfe', 'bpt'],
		['teper', 'tepfe', 'bpt'],
		['berke', 'bfeke', 'ke'],
		['perse', 'pfese', 'se'],
		['mempe', 'mvepe', 'plain'],
		['dipe', 'dipe', 'plain'],
		['kese', 'kese', 'se'],
		['ber', 'bfe', 'bpt'],
		['per', 'pfe', 'bpt'],
		['ter', 'tfe', 'bpt'],
		['meng', 'meng', 'meng'],
		['peng', 'peng', 'peng'],
		['mem', 'mem', 'mem'],
		['pem', 'pem', 'pem'],
		['men', 'men', 'men'],
		['pen', 'pen', 'pen'],
		['meny', 'me', 'keep_ny'],
		['peny', 'pe', 'keep_ny'],
		['me', 'me', 'me'],
		['pe', 'pe', 'pe'],
		['di', 'di', 'di'],
		['ke', 'ke', 'ke'],
		['se', 'se', 'se'],
		['be', 'be', 'plain'],
	];

	function stripKnownSuffix(word, hasManualAccent, dict, isNominal) {
		var plain = stripAccents(word);
		if (plain.length < 4 || dict.irreg[plain] !== undefined) return null;
		// -kan (nominal peN-/pe-/ke-/per- stems do not take verbal -kan, e.g. penegakan = peN- + tegak + -an)
		if (!isNominal && plain.endsWith('kan') && plain.length >= 6 && !KAN_ROOTS.has(plain) && !dict.ngNonSuf.has(plain)) {
			var bk = plain.slice(0, -3);
			if (isKnownRoot(bk, dict) || bk.endsWith('ng') || bk.endsWith('er') || bk.endsWith('n')) {
				if (!dict.eFront.has(plain) && !dict.vRoots.has(plain) && !dict.kRoots.has(plain)) {
					return { stem: word.slice(0, -3), suf: 'kan' };
				}
			}
		}
		// -an
		if (plain.endsWith('an') && plain.length >= 5 && !AN_ROOTS.has(plain)) {
			var ba = plain.slice(0, -2);
			var isSpecialAn = /(?:ai|au|oi)$/.test(ba) || ba.endsWith('a') || dict.irreg[ba] !== undefined;
			if ((isSpecialAn || (!isKnownRoot(plain, dict) && ba.length >= 4)) && (isKnownRoot(ba, dict) || ba.endsWith('er') || /(?:ai|au|oi)$/.test(ba))) {
				if (ba.length >= 3 && (!dict.eFront.has(plain) || dict.eFront.has(ba))) {
					return { stem: word.slice(0, -2), suf: 'an' };
				}
			}
		}
		// -i
		if (plain.endsWith('i') && plain.length >= 4 && !I_ROOTS.has(plain)) {
			var bi = plain.slice(0, -1);
			if (plain.endsWith('ai')) {
				if (!dict.aiRoots.has(plain) && !dict.nonDiph.has(plain) && dict.aRoots.has(bi)) {
					return { stem: word.slice(0, -1), suf: 'i' };
				}
			} else if (dict.irreg[bi] !== undefined || dict.eFront.has(bi) || dict.vRoots.has(bi) || dict.kRoots.has(bi)) {
				if (!isKnownRoot(plain, dict)) {
					return { stem: word.slice(0, -1), suf: 'i' };
				}
			}
		}
		return null;
	}

	function isVowelRoot(plain, dict) {
		if (!plain || !VOWELS.has(plain[0])) return false;
		return dict.vRoots.has(plain) || dict.irreg[plain] !== undefined || dict.eFront.has(plain);
	}

	function encodeCore(word, hasManualAccent, dict, depth, isNominal) {
		var plain = stripAccents(word);
		if (!plain) return '';

		// 1. Direct irregular override (only if user didn't add manual accents).
		if (!hasManualAccent && dict.irreg[plain] !== undefined) {
			return dict.irreg[plain];
		}

		// 2. If word is directly in eFront and does NOT require prefix-boundary
		// splitting (e.g. ber-/per-/ter-/meng-/peng-/di- + vowel or -ngk suffix),
		// encode it directly with its \u00e9 pattern.
		var needsPrefixSplit = (
			/^(?:ber|per|ter|memper|diper|seper|keber|keper|keter|teper)[aiueo\u00e9\u00e8]/.test(plain) ||
			/^(?:berpeng|meng|peng)[aiueo\u00e9\u00e8]/.test(plain) ||
			/^di[aiueo\u00e9\u00e8]/.test(plain) ||
			/^ke[aiueo\u00e9\u00e8]/.test(plain) ||
			/^se[aiueo\u00e9\u00e8]/.test(plain) ||
			/(?:ngkan|nglah|ngkah|erkan|erlah)$/.test(plain) ||
			/(?:ai|au|oi)an$/.test(plain) ||
			/aian$/.test(plain) ||
			/ai$/.test(plain)
		);
		if (!needsPrefixSplit && dict.eFront.has(plain) && !hasManualAccent) {
			return encodeMorpheme(word, { hasManualAccent: false, skipIrreg: true }, dict);
		}

		// 3. Try suffix stripping on bare/root core if no prefix matches better.
		if (depth >= 3) {
			return encodeMorpheme(word, { hasManualAccent: hasManualAccent }, dict);
		}

		// Special compound prefix `berpeng-` (e.g. berpengalaman).
		if (plain.startsWith('berpeng') && plain.length >= 10) {
			return 'bfe' + encodeCore(word.slice(3), hasManualAccent, dict, depth + 1, true);
		}

		// 4. Try prefixes when the remainder is valid or triggers a boundary rule.
		for (var i = 0; i < PREFIXES.length; i++) {
			var p = PREFIXES[i][0];
			var pujPre = PREFIXES[i][1];
			var kind = PREFIXES[i][2];
			if (!plain.startsWith(p)) continue;
			var rest = word.slice(p.length);
			var restPlain = stripAccents(rest);
			if (restPlain.length < 2) continue;
			// Never cut right before an assimilated nasal cluster (would strand `,v`).
			if (/^(?:m[bfpv]|n[cdjtzk]|ng[ghklrs'\u2019])/.test(restPlain)) continue;
			var childNom = !!isNominal || p === 'pe' || p === 'per' || p === 'pem' || p === 'pen' || p === 'peng' || p === 'peny' || p === 'ke' || p === 'keber' || p === 'keper' || p === 'keter' || p === 'kese' || p === 'perse';

			if (kind === 'ketidak') {
				if (restPlain.length >= 3) {
					return 'ketidaf' + encodeCore(rest, hasManualAccent, dict, depth + 1, true);
				}
				continue;
			}

			if (kind === 'meng' || kind === 'peng') {
				if (VOWELS.has(rest[0])) {
					return encodeMengPengVowel(kind === 'peng', rest, hasManualAccent, dict, depth);
				}
				if (restPlain.length >= 3 && (restPlain[0] === 'g' || restPlain[0] === 'h' || restPlain[0] === 'k' || restPlain[0] === 'l' || restPlain[0] === 'r' || restPlain[0] === 's')) {
					var innerSuf = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || innerSuf || restPlain.startsWith('kh')) {
						return (kind === 'peng' ? 'pve' : 'mve') + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
					}
				}
				continue;
			}

			if (kind === 'bpt') {
				if (VOWELS.has(rest[0])) {
					// Check the single-prefix form isn't a true root in bptV (e.g. beras, perempuan, terang).
					var singleForm = (p === 'ber' || p === 'per' || p === 'ter') ? plain : plain.slice(p.length - 3);
					var singleBase = stripKnownSuffix(singleForm, hasManualAccent, dict, childNom);
					// Check if `rest` starts with a vowel and `singleForm` (without its outer suffix)
					// is a true root or be-r/pe-r/te-r word in bptV (e.g. beras, berupa, perawatan).
					var singleNoSuf = singleForm.replace(/(?:an|kan|i)$/, '');
					if (dict.bptV.has(singleForm) || (singleBase && dict.bptV.has(singleBase.stem)) || dict.bptV.has(singleNoSuf)) {
						continue;
					}
					// Require `rest` (or its suffix-stripped base) to be a real vowel-initial root
					// so `berupa` (be-+rupa), `berakit` (be-+rakit), `perampok` (pe-+rampok) stay intact.
					var restSuf = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					var restIsV = isVowelRoot(restPlain, dict) || (restSuf && isVowelRoot(stripAccents(restSuf.stem), dict));
					if (restIsV) {
						return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
					}
				} else if (restPlain.length >= 3) {
					var bptSuf = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || bptSuf || /^(?:ke|se|pe|be|te)/.test(restPlain)) {
						if (!isKnownRoot(plain, dict) || dict.irreg[restPlain] !== undefined || dict.eFront.has(restPlain)) {
							return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
						}
					}
				}
				continue;
			}

			if (kind === 'di') {
				if (VOWELS.has(rest[0])) {
					var diSuf = stripKnownSuffix(plain, hasManualAccent, dict, false);
					if (dict.diV.has(plain) || (diSuf && dict.diV.has(diSuf.stem))) {
						continue;
					}
					return 'di' + encodeCore(rest, hasManualAccent, dict, depth + 1, false);
				}
				if (restPlain.length >= 3 && !isKnownRoot(plain, dict)) {
					var diInner = stripKnownSuffix(rest, hasManualAccent, dict, false);
					if (isKnownRoot(restPlain, dict) || diInner || restPlain.startsWith('meny')) {
						return 'di' + encodeCore(rest, hasManualAccent, dict, depth + 1, false);
					}
				}
				continue;
			}

			if (kind === 'ke' || kind === 'se') {
				if (VOWELS.has(rest[0])) {
					if (plain === 'keong' || isKnownRoot(plain, dict)) continue;
					if (restPlain.length >= 2) {
						return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
					}
				}
				if (restPlain.length >= 3 && !isKnownRoot(plain, dict)) {
					var ksInner = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || ksInner || /^(?:ke|se|ber|per|ter|pe)/.test(restPlain)) {
						if (!AN_ROOTS.has(plain)) {
							return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
						}
					}
				}
				continue;
			}

			if (kind === 'mem' || kind === 'pem') {
				var preM = kind === 'pem' ? 'pve' : 'mve';
				if (AFTER_M.has(rest[0]) && restPlain.length >= 3) {
					var mInner = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || mInner || restPlain.startsWith('per')) {
						return preM + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
					}
				} else if (VOWELS.has(rest[0]) && restPlain.length >= 3) {
					var pStem = 'p' + restPlain;
					var pInner = stripKnownSuffix('p' + rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(pStem, dict) || pInner) {
						var pEnc = encodeCore('p' + rest, hasManualAccent, dict, depth + 1, childNom);
						if (pEnc.startsWith('p')) return (kind === 'pem' ? 'pe' : 'me') + 'm' + pEnc.slice(1);
					}
				}
				continue;
			}

			if (kind === 'men' || kind === 'pen') {
				var preN = kind === 'pen' ? 'pve' : 'mve';
				if (AFTER_N.has(rest[0]) && rest[0] !== 'k' && restPlain.length >= 3) {
					var nInner = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || nInner) {
						return preN + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
					}
				} else if (VOWELS.has(rest[0]) && restPlain.length >= 3) {
					// t-elision: menaati (taat), menerpa (terpa), menentukan (tentu), menerima (terima).
					var tStem = 't' + restPlain;
					var tInner = stripKnownSuffix('t' + rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(tStem, dict) || tInner) {
						var tEnc = encodeCore('t' + rest, hasManualAccent, dict, depth + 1, childNom);
						if (tEnc.startsWith('t')) return (kind === 'pen' ? 'pe' : 'me') + 'n' + tEnc.slice(1);
					}
				}
				continue;
			}

			if (kind === 'keep_ny' && VOWELS.has(rest[0]) && restPlain.length >= 3) {
				var sStem = 's' + restPlain;
				var sInner = stripKnownSuffix('s' + rest, hasManualAccent, dict, childNom);
				if (isKnownRoot(sStem, dict) || sInner) {
					var sEnc = encodeCore('s' + rest, hasManualAccent, dict, depth + 1, childNom);
					if (sEnc.startsWith('s') && !sEnc.startsWith('s;')) {
						return pujPre + 'x' + sEnc.slice(1);
					}
				}
				continue;
			}

			if (kind === 'me' || kind === 'pe' || kind === 'plain') {
				// Never split `pe`/`me`/`be` right before `r` + consonant (e.g. `perbaikan` -> `pe` + `rbaikan`).
				if (/^r[^aiueo\u00e9\u00e8\u00ea]/.test(restPlain)) continue;
				if (restPlain.length >= 3 && !isKnownRoot(plain, dict) && !AN_ROOTS.has(plain)) {
					var plInner = stripKnownSuffix(rest, hasManualAccent, dict, childNom);
					if (isKnownRoot(restPlain, dict) || plInner) {
						if (dict.irreg[restPlain] !== undefined || dict.eFront.has(restPlain) || plInner || restPlain.startsWith('r') || restPlain.startsWith('k')) {
							if (p === 'me' || p === 'pe') {
								if (/^[lmnrwy]/.test(restPlain)) {
									return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
								}
							} else {
								return pujPre + encodeCore(rest, hasManualAccent, dict, depth + 1, childNom);
							}
						}
					}
				}
			}
		}

		// 5. Try derivational suffix stripping (-kan, -an, -i) on the remaining core.
		var sufHit = stripKnownSuffix(word, hasManualAccent, dict, isNominal);
		if (sufHit) {
			var stemPlain = stripAccents(sufHit.stem);
			var stemPuj = encodeCore(sufHit.stem, hasManualAccent, dict, depth + 1, isNominal);
			return attachSuffix(stemPuj, stemPlain, sufHit.suf, dict);
		}

		// 6. Single morpheme fallback.
		return encodeMorpheme(word, { hasManualAccent: hasManualAccent }, dict);
	}

	function encodeWord(raw, dict) {
		if (!raw) return '';
		// Respect manual backslash boundary separator.
		if (raw.indexOf('\\') !== -1) {
			var segs = raw.split('\\');
			var acc = '';
			for (var i = 0; i < segs.length; i++) {
				if (segs[i]) acc += encodeWord(segs[i], dict);
			}
			return acc;
		}
		var lower = raw.toLowerCase();
		var hasManualAccent = /[\u00e9\u00e8\u00ea]/.test(lower);
		var plain = stripAccents(lower);
		if (!hasManualAccent && dict.irreg[plain] !== undefined) {
			return dict.irreg[plain];
		}
		var stripped = stripTrailingClitics(lower, hasManualAccent, dict);
		var corePuj = encodeCore(stripped.core, hasManualAccent, dict, 0);
		for (var j = 0; j < stripped.clitics.length; j++) {
			corePuj += encodeClitic(stripped.clitics[j]);
		}
		return corePuj;
	}

	function matchesMeN(rootPlain, bStemPlain) {
		if (!rootPlain || rootPlain.length < 2) return false;
		var c0 = rootPlain[0];
		if (c0 === 't' && rootPlain[1] !== 'h' && bStemPlain === 'men' + rootPlain.slice(1)) return true;
		if (c0 === 's' && rootPlain[1] !== 'y' && bStemPlain === 'meny' + rootPlain.slice(1)) return true;
		if (c0 === 'p' && bStemPlain === 'mem' + rootPlain.slice(1)) return true;
		if (c0 === 'k' && rootPlain[1] !== 'h' && bStemPlain === 'meng' + rootPlain.slice(1)) return true;
		if (AFTER_M.has(c0) && bStemPlain === 'mem' + rootPlain) return true;
		if (AFTER_N.has(c0) && c0 !== 'k' && bStemPlain === 'men' + rootPlain) return true;
		if ((c0 === 'g' || c0 === 'h' || VOWELS.has(c0)) && bStemPlain === 'meng' + rootPlain) return true;
		if (/^[lmnrwy]/.test(c0) && bStemPlain === 'me' + rootPlain) return true;
		return false;
	}

	function stripRedupSuffixes(word, dict) {
		var s = stripTrailingClitics(word, false, dict);
		var cur = s.core;
		var sufs = [];
		var plain = stripAccents(cur);
		if (plain.endsWith('kan') && plain.length >= 6 && !KAN_ROOTS.has(plain)) {
			sufs.unshift('kan'); cur = cur.slice(0, -3);
		} else if (plain.endsWith('an') && plain.length >= 5 && !AN_ROOTS.has(plain)) {
			sufs.unshift('an'); cur = cur.slice(0, -2);
		} else if (plain.endsWith('i') && plain.length >= 4 && !I_ROOTS.has(plain)) {
			sufs.unshift('i'); cur = cur.slice(0, -1);
		}
		return { stem: cur, sufs: sufs.concat(s.clitics) };
	}

	function encodeRedupSuffixes(sufs) {
		var out = '';
		for (var i = 0; i < sufs.length; i++) {
			var sf = sufs[i];
			if (sf === 'an') out += 'nf';
			else if (sf === 'kan') out += 'knf';
			else if (sf === 'i') out += 'ai';
			else out += encodeClitic(sf);
		}
		return out;
	}

	var REDUP_PRE = [
		'memper', 'diper', 'terper', 'keber', 'keper', 'keter', 'seper', 'seber',
		'meng', 'meny', 'peng', 'peny', 'ber', 'per', 'ter', 'mem', 'men', 'pem',
		'pen', 'me', 'pe', 'di', 'ke', 'se', 'be', 'te', '',
	];

	function encodeAcronym(tok) {
		var s = tok.toLowerCase();
		var out = '';
		for (var i = 0; i < s.length; i++) {
			var c = s[i];
			if (c === 'a' || c === 'e' || c === 'i' || c === 'o' || c === 'u') out += 'a';
			else if (c === 'f' || c === 'v') out += 'p;';
			else if (c === 'z') out += 'j;';
			else if (c === 'q') out += 'k';
			else if (c === 'x') out += 'ks';
			else out += c;
		}
		return out + '/';
	}

	function isAcronym(tok, isAllCapsDoc, dict) {
		if (isAllCapsDoc) return false;
		if (!/^[A-Z]{2,5}$/.test(tok)) return false;
		var hasVowel = /[AIUEO]/.test(tok);
		if (!hasVowel) return true;
		return dict.acronyms.has(tok.toLowerCase());
	}

	function transliterateToken(tok, isAllCapsDoc, dict) {
		if (isAcronym(tok, isAllCapsDoc, dict)) {
			return encodeAcronym(tok);
		}
		if (tok.indexOf('-') === -1) {
			return encodeWord(tok, dict);
		}
		var parts = tok.split('-');
		if (parts.length === 2 && parts[0] && parts[1]) {
			var aRaw = parts[0], bRaw = parts[1];
			var aPlain = stripAccents(aRaw.toLowerCase());
			var bPlain = stripAccents(bRaw.toLowerCase());

			// 1. Full reduplication: anak-anak -> ankf-/
			if (aPlain === bPlain && aPlain.length >= 2) {
				return encodeWord(aRaw, dict) + '-/';
			}

			// 1b. Full reduplication with trailing clitic only (e.g. kebebasan-kebebasannya -> kebzbsnf-/x).
			var bClit = stripTrailingClitics(bPlain, false, dict);
			if (bClit.clitics.length > 0 && aPlain === bClit.core && aPlain.length >= 2) {
				return encodeWord(aRaw, dict) + '-/' + encodeRedupSuffixes(bClit.clitics);
			}

			// 2. Prefixed reduplication without stripping b's derivational suffix
			//    (e.g. sehari-hari -> sehri-/, berkali-kali -> bfekli-/, berakit-rakit -> berkitf-/).
			for (var i0 = 0; i0 < REDUP_PRE.length; i0++) {
				var pre0 = REDUP_PRE[i0];
				if (pre0 && !aPlain.startsWith(pre0)) continue;
				var aStem0 = aPlain.slice(pre0.length);
				if (aStem0.length >= 2 && aStem0 === bClit.core) {
					return encodeWord(aRaw, dict) + '-/' + encodeRedupSuffixes(bClit.clitics);
				}
			}

			// 2b. Prefixed / suffixed / confixed reduplication.
			var bInfo = stripRedupSuffixes(bPlain, dict);
			for (var i = 0; i < REDUP_PRE.length; i++) {
				var pre = REDUP_PRE[i];
				if (pre && !aPlain.startsWith(pre)) continue;
				var aStem = aPlain.slice(pre.length);
				if (aStem.length >= 2 && aStem === bInfo.stem) {
					return encodeWord(aRaw, dict) + '-/' + encodeRedupSuffixes(bInfo.sufs);
				}
			}

			// 3. Reciprocal X-meN-X: tarik-menarik -> trikf-mve/, surat-menyuratnya -> surtf-mve/x
			if (matchesMeN(aPlain, bInfo.stem)) {
				return encodeWord(aRaw, dict) + '-mve/' + encodeRedupSuffixes(bInfo.sufs);
			}
			// Also handle no-suffix check on raw bPlain (in case stemmer over-stripped -i/-an).
			if (matchesMeN(aPlain, bPlain)) {
				return encodeWord(aRaw, dict) + '-mve/';
			}
		}
		// Fallback: non-reduplicated hyphenated token.
		var out = [];
		for (var j = 0; j < parts.length; j++) {
			out.push(transliterateToken(parts[j], isAllCapsDoc, dict));
		}
		return out.join('-');
	}

	function transliterate(indo, customDict) {
		if (!indo) return '';
		var trimmed = indo.trim();
		if (trimmed === '***' || trimmed === '*****') return indo;
		var dict = customDict ? loadDict(customDict) : getDict();

		var hasUpper = /[A-Z]/.test(indo);
		var hasLower = /[a-z\u00e9\u00e8]/.test(indo);
		var wordMatches = indo.match(/[A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff]{2,}/g);
		var wordCount = wordMatches ? wordMatches.length : 0;
		var isAllCapsDoc = hasUpper && !hasLower && wordCount >= 2;

		var re = /(\s+)|(\d+(?:[.,]\d+)*(?:\/\d+(?:[.,]\d+)*)?)|(ke-\d+)|([A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+(?:['\u2019-][A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+)*(?:\/[A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+(?:['\u2019-][A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+)*)+)|([A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+(?:['\u2019-][A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\\]+)*)|(["\u201c\u201d])|([.,;:?!])|(.)/gi;
		var out = [];
		var inQuote = false;
		var m;
		while ((m = re.exec(indo)) !== null) {
			if (m[1]) {
				out.push(m[1]);
			} else if (m[2]) {
				out.push(m[2].replace(/\//g, ':'));
			} else if (m[3]) {
				out.push(m[3].toLowerCase());
			} else if (m[4]) {
				var sides = m[4].split('/');
				var encSides = [];
				for (var s = 0; s < sides.length; s++) {
					encSides.push(transliterateToken(sides[s], isAllCapsDoc, dict));
				}
				out.push(encSides.join('='));
			} else if (m[5]) {
				out.push(transliterateToken(m[5], isAllCapsDoc, dict));
			} else if (m[6]) {
				var q = m[6];
				var isOpen = (q === '\u201c') || (q === '"' && !inQuote);
				if (isOpen) {
					out.push('[');
					inQuote = true;
				} else {
					if (out.length > 0 && out[out.length - 1] === ' ') out.pop();
					out.push(']');
					inQuote = false;
				}
			} else if (m[7]) {
				var punc = m[7] === ';' ? ',' : m[7];
				var prev = out.length > 0 ? out[out.length - 1] : '';
				if (prev && !/\s$/.test(prev)) {
					out.push(' ');
				}
				out.push(punc);
			} else if (m[8] !== undefined) {
				out.push(m[8]);
			}
		}
		return out.join('');
	}

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = { transliterate: transliterate, decodeFrontCoded: decodeFrontCoded };
	} else {
		root.PujanggaTransliterate = transliterate;
	}
})(typeof globalThis !== 'undefined' ? globalThis : window);
