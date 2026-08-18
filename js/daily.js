// その日の一言と、連続日数（ストリーク）。
//
// 一言は日付から決まるので、同じ日に何度開いても変わらない。
// 日が変わると次の一言になる。

export const QUOTES = [
  { ja: '削る勇気が、伝える力になる。',                       en: 'Cut until only the point remains.' },
  { ja: '要約とは、何を残すかではなく、何を捨てるかを決める作業だ。', en: 'Summarizing is deciding what to throw away.' },
  { ja: '百字で言えないことは、まだわかっていない。',           en: "If you can't say it briefly, you don't understand it yet." },
  { ja: '短く書けたぶんだけ、深く読めている。',                 en: 'The shorter you write it, the deeper you read it.' },
  { ja: '「わかったつもり」は、書いた瞬間に崩れる。',           en: 'Reading feels easy — until you have to write it down.' },
  { ja: '一語削るごとに、残りの言葉が強くなる。',               en: 'Every word you delete makes the rest louder.' },
  { ja: 'たくさん読む必要はない。深く読めばいい。',             en: "You don't need to read more. You need to read deeper." },
  { ja: '要約は、理解の証明であって、近道ではない。',           en: 'A summary is proof of understanding, not a shortcut around it.' },
  { ja: '毎日ひとつ。一年で三百六十五。',                       en: "One passage a day. That's 365 a year." },
  { ja: '昨日の自分より、1点でいい。',                          en: "Beat yesterday by one point. That's enough." },
  { ja: '今日の一問が、本番の日の力になる。',                   en: "Today's one question becomes your strength on the real day." },
  { ja: 'あとはやるだけだ。',                                   en: 'JUST DO IT!' },
  { ja: '継続は力なり。',                                       en: 'Persistence is power.' },
  { ja: '千里の道も一歩から。',                                 en: 'A journey of a thousand miles begins with a single step.' },
  { ja: '簡潔は才能の姉妹である。　― チェーホフ',               en: '"Brevity is the sister of talent." — Anton Chekhov' },
];

/** ローカル日付の 'YYYY-MM-DD'。 */
function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** その日の一言。日付から決まるので同じ日なら何度開いても同じ。 */
export function quoteOfTheDay(date = new Date()) {
  const n = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return QUOTES[n % QUOTES.length];
}

/** 何日連続でフリーズがひとつもらえるか。 */
export const FREEZE_EVERY = 3;
/** 貯めておける上限。 */
export const FREEZE_MAX = 3;

/**
 * 連続で書いた日数と、連続フリーズの在庫。
 *
 * 状態を保存せず、毎回すべて解答履歴から数え直している。
 * こうしておくと、バックアップから復元しても別の端末に移しても
 * フリーズの数が自動的に一致する（ズレようがない）。
 *
 * フリーズは Duolingo と同じ挙動にした：
 *   ・書けなかった日に自動で1つ消費し、記録は途切れない
 *   ・ただしその日は「連続日数」に加算されない（守るだけ）
 *   ・連続で休むと、その日数ぶん消費する
 *   ・今日はまだ終わっていないので、消費も途切れ判定もしない
 */
export function computeStreak(attempts) {
  const days = new Set(attempts.map((a) => dayKey(a.createdAt)));
  const doneToday = days.has(dayKey(Date.now()));

  if (!days.size) {
    return { count: 0, doneToday: false, total: 0,
             freezes: 0, frozenDays: [], usedFreezes: 0, toNextFreeze: FREEZE_EVERY };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = dayKey(today.getTime());

  const cursor = new Date(`${[...days].sort()[0]}T00:00:00`);
  let count = 0;
  let freezes = 0;
  let usedFreezes = 0;
  const frozenDays = [];

  while (cursor <= today) {
    const key = dayKey(cursor.getTime());

    if (days.has(key)) {
      count++;
      if (count % FREEZE_EVERY === 0) freezes = Math.min(FREEZE_MAX, freezes + 1);
    } else if (key !== todayKey) {
      if (freezes > 0) {
        freezes--;
        usedFreezes++;
        frozenDays.push(key);   // 守られた日。日数は増やさない
      } else {
        count = 0;              // 守れなかった。ここで途切れる
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const toNextFreeze = freezes >= FREEZE_MAX ? 0 : FREEZE_EVERY - (count % FREEZE_EVERY);
  return { count, doneToday, total: days.size, freezes, frozenDays, usedFreezes, toNextFreeze };
}

/** 'YYYY-MM-DD' の前日を返す。 */
export function previousDayKey(base = Date.now()) {
  const d = new Date(base);
  d.setDate(d.getDate() - 1);
  return dayKey(d.getTime());
}

/** ストリークの状態に応じた一言。淡々と、でも積み上がりが見えるように。 */
export function streakMessage({ count, doneToday, total }) {
  if (!total) return { cls: 'todo', text: 'まずは1本。ここから始まる。' };

  if (doneToday) {
    if (count >= 30) return { cls: 'done', text: '今日のぶんも書けた。もう習慣だ。' };
    if (count >= 7)  return { cls: 'done', text: '今日のぶんも書けた。いい流れ。' };
    if (count >= 2)  return { cls: 'done', text: '今日のぶんも書けた。' };
    return { cls: 'done', text: '今日のぶん、完了。' };
  }

  if (count > 0) return { cls: 'todo', text: `今日のぶんがまだ。${count}日の流れを切らすな。` };
  return { cls: 'todo', text: '今日からまた積み上げよう。' };
}

/* ────────────── 週次サマリー ────────────── */

/** その週の月曜日 0:00。 */
function weekStart(base) {
  const d = new Date(base);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // 月曜始まり
  return d;
}

function bucket(attempts, from, to) {
  const list = attempts.filter((a) => a.createdAt >= from && (to === null || a.createdAt < to));
  const days = new Set(list.map((a) => dayKey(a.createdAt))).size;
  const scores = list.map((a) => a.result?.totalScore).filter((s) => typeof s === 'number');
  const avg = scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;
  return { days, count: list.length, avg };
}

/** 今週と先週の成績。先週と比べた平均点の差も返す。 */
export function weeklySummary(attempts) {
  const thisWeek = weekStart(new Date()).getTime();
  const lastWeek = thisWeek - 7 * 86400000;

  const cur = bucket(attempts, thisWeek, null);
  const prev = bucket(attempts, lastWeek, thisWeek);
  const delta = cur.avg !== null && prev.avg !== null ? cur.avg - prev.avg : null;

  return { cur, prev, delta };
}
