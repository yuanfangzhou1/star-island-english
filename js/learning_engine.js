/**
 * Adaptive English Learning Engine (Tracks both WORDS and ALL 85 Teacher Dictation Items!)
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const DEFAULT_PROFILE = () => ({
    seenCount: 0,
    lastSeenDay: 0,
    lastSeenTs: 0,
    nextReviewTs: 0,
    reviewStage: 0,
    listening: { ok: 0, fail: 0, firstTryOk: 0 },
    reading: { ok: 0, fail: 0, firstTryOk: 0 },
    recall: { ok: 0, fail: 0, firstTryOk: 0 },
    spelling: { ok: 0, fail: 0, firstTryOk: 0 },
    sentence: { ok: 0, fail: 0, firstTryOk: 0 },
    retention: { verifiedDays: 0, lastVerifiedDay: 0 },
    hintsUsed: 0
  });

  const REVIEW_INTERVAL_HOURS = [0.2, 24, 72, 144, 312];

  class LearningEngine {
    constructor() {
      this.records = {};
      this.teacherRecords = {}; // Keyed by TEACHER_85 id (u1_lovely ... u6_s6)
      this.settings = {
        dailyLimitMin: 25,
        focusUnit: 0,
        spellingFreq: 'medium',
        zhAssistMode: 'auto',
        voiceName: '',
        speechRate: 0.86
      };
      this.stats = {
        totalPlaySeconds: 0,
        tasksCompleted: 0,
        sessionsCount: 1,
        recentMistakes: []
      };
    }

    load(saved) {
      if (!saved) return;
      this.records = saved.records || {};
      this.teacherRecords = saved.teacherRecords || {};
      this.settings = Object.assign({}, this.settings, saved.settings || {});
      this.stats = Object.assign({}, this.stats, saved.stats || {});
    }

    serialize() {
      return {
        records: this.records,
        teacherRecords: this.teacherRecords,
        settings: this.settings,
        stats: this.stats
      };
    }

    ensure(wordId) {
      if (!wordId || !SI.Curriculum.WORD_BY_ID[wordId]) return null;
      if (!this.records[wordId]) this.records[wordId] = DEFAULT_PROFILE();
      return this.records[wordId];
    }

    ensureTeacher(teacherId) {
      if (!teacherId || !SI.Curriculum.TEACHER_BY_ID[teacherId]) return null;
      if (!this.teacherRecords[teacherId]) {
        this.teacherRecords[teacherId] = { seen: 0, ok: 0, fail: 0, dictatedOk: 0, dictatedFail: 0, lastDay: 0 };
      }
      return this.teacherRecords[teacherId];
    }

    recordExposure(wordId, gameDay = 1) {
      const rec = this.ensure(wordId);
      if (rec) {
        rec.seenCount += 1;
        rec.lastSeenDay = gameDay;
        rec.lastSeenTs = Date.now();
        if (rec.reviewStage === 0) {
          rec.reviewStage = 1;
          rec.nextReviewTs = Date.now() + 5 * 60 * 1000;
        }
        const w = SI.Curriculum.WORD_BY_ID[wordId];
        if (w && w.teacherId) this.recordTeacherItem(w.teacherId, null, gameDay);
      } else if (SI.Curriculum.TEACHER_BY_ID[wordId]) {
        this.recordTeacherItem(wordId, null, gameDay);
      }
    }

    recordTeacherItem(teacherId, success = null, gameDay = 1, isDictation = false) {
      const tr = this.ensureTeacher(teacherId);
      if (!tr) return;
      tr.seen += 1;
      tr.lastDay = gameDay;
      if (success === true) {
        tr.ok += 1;
        if (isDictation) tr.dictatedOk += 1;
      } else if (success === false) {
        tr.fail += 1;
        if (isDictation) tr.dictatedFail += 1;
      }
    }

    getTeacherBadge(teacherId) {
      const tr = this.teacherRecords[teacherId];
      if (!tr || tr.seen === 0) return 'gray';
      const total = tr.ok + tr.fail;
      if (total === 0) return 'yellow'; // seen/heard
      const acc = tr.ok / total;
      if (tr.dictatedOk > 0 && acc >= 0.75) return 'green';
      if (tr.ok >= 2 && acc >= 0.75) return 'green';
      if (acc >= 0.45) return 'yellow';
      return 'red';
    }

    recordAttempt(wordId, skill, success, { firstTry = true, usedHint = false, gameDay = 1 } = {}) {
      if (SI.Curriculum.TEACHER_BY_ID[wordId]) {
        this.recordTeacherItem(wordId, success, gameDay, skill === 'spelling');
        return;
      }
      const rec = this.ensure(wordId);
      if (!rec) return;
      const bucket = rec[skill] || rec.listening;
      rec.seenCount += 1;
      if (usedHint) rec.hintsUsed += 1;

      if (success && firstTry && !usedHint && rec.lastSeenDay > 0 && gameDay > rec.lastSeenDay) {
        if (rec.retention.lastVerifiedDay !== gameDay) {
          rec.retention.verifiedDays += 1;
          rec.retention.lastVerifiedDay = gameDay;
        }
      }

      if (success) {
        bucket.ok += 1;
        if (firstTry && !usedHint) {
          bucket.firstTryOk += 1;
          rec.reviewStage = Math.min(5, rec.reviewStage + 1);
          const hrs = REVIEW_INTERVAL_HOURS[Math.min(rec.reviewStage - 1, REVIEW_INTERVAL_HOURS.length - 1)] || 24;
          rec.nextReviewTs = Date.now() + hrs * 3600 * 1000;
        }
      } else {
        bucket.fail += 1;
        rec.reviewStage = Math.max(1, rec.reviewStage - 1);
        rec.nextReviewTs = Date.now() + 3 * 60 * 1000;
        this.stats.recentMistakes.unshift({ wordId, skill, ts: Date.now() });
        if (this.stats.recentMistakes.length > 40) this.stats.recentMistakes.pop();
      }

      rec.lastSeenDay = gameDay;
      rec.lastSeenTs = Date.now();
      const w = SI.Curriculum.WORD_BY_ID[wordId];
      if (w && w.teacherId) this.recordTeacherItem(w.teacherId, success, gameDay, skill === 'spelling');
    }

    getSkillScore(wordId, skill) {
      const rec = this.records[wordId];
      if (!rec || !rec[skill]) return 0;
      const b = rec[skill];
      const total = b.ok + b.fail;
      if (total === 0) return 0;
      const accuracy = b.ok / total;
      const independence = b.firstTryOk / Math.max(1, b.ok);
      const confidence = Math.min(1, total / 3);
      return Math.round((accuracy * 0.65 + independence * 0.35) * confidence * 100);
    }

    getSkillBadge(wordId, skill) {
      const rec = this.records[wordId];
      if (!rec) return 'gray';
      if (skill === 'retention') {
        if (rec.retention.verifiedDays >= 2) return 'green';
        if (rec.retention.verifiedDays === 1) return 'yellow';
        return 'gray';
      }
      const b = rec[skill];
      if (!b || b.ok + b.fail === 0) return 'gray';
      const score = this.getSkillScore(wordId, skill);
      if (score >= 75) return 'green';
      if (score >= 40) return 'yellow';
      return 'red';
    }

    getScaffold(wordId) {
      if (this.settings.zhAssistMode === 'always') return { showZh: true, showImage: true, level: 1 };
      if (this.settings.zhAssistMode === 'hidden') return { showZh: false, showImage: true, level: 3 };
      const rec = this.records[wordId];
      if (!rec || rec.seenCount < 2) return { showZh: true, showImage: true, level: 1 };
      const lScore = this.getSkillScore(wordId, 'listening');
      const rScore = this.getSkillScore(wordId, 'reading');
      if (lScore >= 70 && rScore >= 60) return { showZh: false, showImage: false, level: 3 };
      if (lScore >= 40 || rec.seenCount >= 4) return { showZh: false, showImage: true, level: 2 };
      return { showZh: true, showImage: true, level: 1 };
    }

    pickPracticeWords(poolIds, count = 1, skill = 'spelling') {
      const now = Date.now();
      const focusUnit = this.settings.focusUnit;
      const scored = poolIds
        .filter((id) => SI.Curriculum.WORD_BY_ID[id])
        .map((id) => {
          const w = SI.Curriculum.WORD_BY_ID[id];
          const rec = this.records[id];
          let priority = Math.random() * 10;
          if (focusUnit && w.unit === focusUnit) priority += 25;
          if (!rec) priority += 15;
          else {
            const b = rec[skill] || rec.listening;
            if (b.fail > b.ok) priority += 40;
            if (rec.nextReviewTs && rec.nextReviewTs <= now) priority += 30;
            if (this.getSkillScore(id, skill) < 50) priority += 20;
            if (this.getSkillScore(id, 'listening') >= 60 && skill === 'spelling' && this.getSkillScore(id, 'spelling') < 40) {
              priority += 35;
            }
          }
          return { id, priority };
        });
      scored.sort((a, b) => b.priority - a.priority);
      return scored.slice(0, count).map((s) => s.id);
    }

    getSpellingDifficulty(wordId) {
      const score = this.getSkillScore(wordId, 'spelling');
      const freq = this.settings.spellingFreq;
      if (freq === 'low') return score >= 70 ? 2 : 1;
      if (freq === 'high') {
        if (score >= 80) return 4;
        if (score >= 55) return 3;
        if (score >= 25) return 2;
        return 1;
      }
      if (score >= 75) return 3;
      if (score >= 35) return 2;
      return 1;
    }

    getReport() {
      const encounteredIds = Object.keys(this.records).filter((id) => this.records[id].seenCount > 0);
      const teacherSeen = Object.keys(this.teacherRecords).filter((id) => this.teacherRecords[id].seen > 0).length;
      const teacherMastered = SI.Curriculum.TEACHER_85.filter((x) => this.getTeacherBadge(x.id) === 'green').length;

      const calcAvg = (skill) => {
        const vals = encounteredIds
          .filter((id) => {
            const b = this.records[id][skill];
            return b && b.ok + b.fail > 0;
          })
          .map((id) => this.getSkillScore(id, skill));
        if (!vals.length) return 0;
        return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
      };

      const freqMisspelled = encounteredIds
        .filter((id) => {
          const sp = this.records[id].spelling;
          return sp && sp.fail > 0 && this.getSkillScore(id, 'spelling') < 65;
        })
        .sort((a, b) => this.records[b].spelling.fail - this.records[a].spelling.fail)
        .slice(0, 6);

      const listenNoSpell = encounteredIds
        .filter((id) => {
          const l = this.getSkillScore(id, 'listening');
          const sp = this.getSkillScore(id, 'spelling');
          return l >= 50 && sp < 45 && SI.Curriculum.WORD_BY_ID[id]?.tier === 'must';
        })
        .slice(0, 6);

      const avgL = calcAvg('listening');
      const avgR = calcAvg('reading');
      const avgSp = calcAvg('spelling');
      const avgSe = calcAvg('sentence');
      const avgRec = calcAvg('recall');
      const weakAreas = [];
      if (avgSp < 65) weakAreas.push('重点词句默写拼写');
      if (avgSe < 70) weakAreas.push('核心句型情景应用');
      if (avgR < 70) weakAreas.push('无中文辅助认读');
      if (avgL < 75) weakAreas.push('自然语速听力反应');
      if (!weakAreas.length) weakAreas.push('跨日巩固与全册复习');

      return {
        playMinutes: Math.max(1, Math.round(this.stats.totalPlaySeconds / 60)),
        tasksCompleted: this.stats.tasksCompleted,
        encounteredCount: encounteredIds.length,
        totalWords: SI.Curriculum.WORDS.length,
        teacherSeen,
        teacherMastered,
        teacherTotal: SI.Curriculum.TEACHER_85.length,
        scores: {
          listening: avgL,
          reading: avgR,
          spelling: avgSp,
          sentence: avgSe,
          comprehension: avgRec || Math.round((avgR + avgSe) / 2)
        },
        freqMisspelled: freqMisspelled.map((id) => SI.Curriculum.WORD_BY_ID[id]?.en).filter(Boolean),
        listenNoSpell: listenNoSpell.map((id) => SI.Curriculum.WORD_BY_ID[id]?.en).filter(Boolean),
        nextFocus: weakAreas
      };
    }
  }

  SI.Learning = new LearningEngine();
})(window.StarIsland);
