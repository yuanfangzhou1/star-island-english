/**
 * Complete PEP Grade 5 Volume 1 Curriculum — 100% Aligned with Teacher's 85 Core Dictation Items (Units 1–6)
 * Covers EVERY word, phrase, and sentence across all 6 units + natural game companions.
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const UNITS = {
    1: { id: 1, name: 'Unit 1 性格与才艺', en: 'Different Friends & Festival', icon: '🎪', color: '#f59e0b' },
    2: { id: 2, name: 'Unit 2 情绪与倾听', en: 'Feelings & Helping Friends', icon: '💛', color: '#8b5cf6' },
    3: { id: 3, name: 'Unit 3 星期与日常', en: 'My Week & Routines', icon: '📅', color: '#ec4899' },
    4: { id: 4, name: 'Unit 4 健康好习惯', en: 'Healthy Habits', icon: '💪', color: '#14b8a6' },
    5: { id: 5, name: 'Unit 5 美食与植物', en: 'Food & Plants', icon: '🍳', color: '#ef4444' },
    6: { id: 6, name: 'Unit 6 自然与天气', en: 'Nature Park & Weather', icon: '🌊', color: '#22c55e' }
  };

  /**
   * Exact 85 Teacher Dictation Items (from the 3 uploaded worksheets)
   * kind: 'word' | 'phrase' | 'sentence'
   */
  const TEACHER_85 = [
    // ================= UNIT 1 (16 items) =================
    { id: 'u1_lovely', unit: 1, kind: 'word', en: 'lovely', zh: '美丽的；优美的', icon: '💖', category: 'trait' },
    { id: 'u1_clever', unit: 1, kind: 'word', en: 'clever', zh: '聪明的；聪颖的', icon: '💡', category: 'trait' },
    { id: 'u1_young', unit: 1, kind: 'word', en: 'young', zh: '幼小的；年轻的', icon: '🌱', category: 'trait' },
    { id: 'u1_hard_working', unit: 1, kind: 'word', en: 'hard-working', zh: '工作努力的；辛勤的', icon: '🔥', category: 'trait' },
    { id: 'u1_jump_rope', unit: 1, kind: 'phrase', en: 'jump rope', zh: '跳绳', icon: '🪢', category: 'ability' },
    { id: 'u1_play_chinese_chess', unit: 1, kind: 'phrase', en: 'play Chinese chess', zh: '下象棋', icon: '♟️', category: 'ability' },
    { id: 'u1_play_the_piano', unit: 1, kind: 'phrase', en: 'play the piano', zh: '弹钢琴', icon: '🎹', category: 'ability' },
    { id: 'u1_make_a_robot', unit: 1, kind: 'phrase', en: 'make a robot', alt: ['make robots'], zh: '制作机器人', icon: '🤖', category: 'ability' },
    { id: 'u1_s1', unit: 1, kind: 'sentence', en: "What's he like?", zh: '他什么样？', icon: '❓' },
    { id: 'u1_s2', unit: 1, kind: 'sentence', en: 'He is tall and strong.', zh: '他又高又壮。', icon: '💪' },
    { id: 'u1_s3', unit: 1, kind: 'sentence', en: 'Is he good at football?', zh: '他擅长踢足球吗？', icon: '⚽' },
    { id: 'u1_s4', unit: 1, kind: 'sentence', en: 'Yes, he is.', zh: '是的。', icon: '👍' },
    { id: 'u1_s5', unit: 1, kind: 'sentence', en: 'What can you do for the festival?', zh: '你能为节日做什么？', icon: '🎪' },
    { id: 'u1_s6', unit: 1, kind: 'sentence', en: 'I can make a robot.', zh: '我能制作机器人。', icon: '🤖' },
    { id: 'u1_s7', unit: 1, kind: 'sentence', en: 'Can he play the piano?', zh: '他会弹钢琴吗？', icon: '🎹' },
    { id: 'u1_s8', unit: 1, kind: 'sentence', en: "No, he can't.", zh: '不，他不会。', icon: '🙅' },

    // ================= UNIT 2 (12 items) =================
    { id: 'u2_sad', unit: 2, kind: 'word', en: 'sad', zh: '悲哀的；难过的', icon: '😢', category: 'feeling' },
    { id: 'u2_worried', unit: 2, kind: 'word', en: 'worried', zh: '担心的；担忧的', icon: '😟', category: 'feeling' },
    { id: 'u2_excited', unit: 2, kind: 'word', en: 'excited', zh: '激动的；兴奋的', icon: '🤩', category: 'feeling' },
    { id: 'u2_angry', unit: 2, kind: 'word', en: 'angry', zh: '愤怒的，生气的', icon: '😠', category: 'feeling' },
    { id: 'u2_talk_parents', unit: 2, kind: 'phrase', en: 'talk with your parents', zh: '与你的父母交流', icon: '👨‍👩‍👧', category: 'social' },
    { id: 'u2_ask_teacher', unit: 2, kind: 'phrase', en: 'ask your teacher for help', zh: '向老师寻求帮助', icon: '👩‍🏫', category: 'social' },
    { id: 'u2_listen_friend', unit: 2, kind: 'phrase', en: 'listen to your friend', zh: '倾听你的朋友', icon: '👂', category: 'social' },
    { id: 'u2_share_ideas', unit: 2, kind: 'phrase', en: 'share ideas', zh: '分享观点，想法', icon: '💡', category: 'social' },
    { id: 'u2_s1', unit: 2, kind: 'sentence', en: "You look sad. What's the matter?", zh: '你看起来不开心。怎么回事？', icon: '💬' },
    { id: 'u2_s2', unit: 2, kind: 'sentence', en: "It's important to listen to each other.", zh: '听取彼此的想法很重要。', icon: '🤝' },
    { id: 'u2_s3', unit: 2, kind: 'sentence', en: 'I need to talk to Mike.', zh: '我需要和 Mike 谈谈。', icon: '🗣️' },
    { id: 'u2_s4', unit: 2, kind: 'sentence', en: 'You can share ideas and help each other.', zh: '你们可以分享观点，互相帮助。', icon: '🌟' },

    // ================= UNIT 3 (18 items) =================
    { id: 'u3_monday', unit: 3, kind: 'word', en: 'Monday', zh: '星期一', icon: '📅', category: 'day' },
    { id: 'u3_tuesday', unit: 3, kind: 'word', en: 'Tuesday', zh: '星期二', icon: '📅', category: 'day' },
    { id: 'u3_wednesday', unit: 3, kind: 'word', en: 'Wednesday', zh: '星期三', icon: '📅', category: 'day' },
    { id: 'u3_thursday', unit: 3, kind: 'word', en: 'Thursday', zh: '星期四', icon: '📅', category: 'day' },
    { id: 'u3_friday', unit: 3, kind: 'word', en: 'Friday', zh: '星期五', icon: '📅', category: 'day' },
    { id: 'u3_saturday', unit: 3, kind: 'word', en: 'Saturday', zh: '星期六', icon: '🎉', category: 'day' },
    { id: 'u3_sunday', unit: 3, kind: 'word', en: 'Sunday', zh: '星期日', icon: '☀️', category: 'day' },
    { id: 'u3_homework', unit: 3, kind: 'phrase', en: 'does her homework', zh: '做她的作业（三单）', icon: '📝', category: 'routine' },
    { id: 'u3_tidies_room', unit: 3, kind: 'phrase', en: 'tidies her room', zh: '整理她的房间（三单）', icon: '🧹', category: 'routine' },
    { id: 'u3_pipa', unit: 3, kind: 'phrase', en: 'has pipa lessons', zh: '上琵琶课（三单）', icon: '🪕', category: 'routine' },
    { id: 'u3_washes_clothes', unit: 3, kind: 'phrase', en: 'washes his clothes', zh: '洗他的衣服（三单）', icon: '👕', category: 'routine' },
    { id: 'u3_s1', unit: 3, kind: 'sentence', en: "What's your favourite day at school?", zh: '你在学校最喜欢哪一天？', icon: '🏫' },
    { id: 'u3_s2', unit: 3, kind: 'sentence', en: 'What do you have on Wednesdays?', zh: '星期三你有什么课？', icon: '📚' },
    { id: 'u3_s3', unit: 3, kind: 'sentence', en: 'I have Chinese, maths, music and PE.', zh: '我有语文，数学，音乐和体育课。', icon: '🎵' },
    { id: 'u3_s4', unit: 3, kind: 'sentence', en: 'What do you usually do on the weekend?', zh: '周末你通常做什么？', icon: '🗓️' },
    { id: 'u3_s5', unit: 3, kind: 'sentence', en: 'I sometimes play chess with my dad.', zh: '我有时候和爸爸下棋。', icon: '♟️' },
    { id: 'u3_s6', unit: 3, kind: 'sentence', en: 'Does your mother work on Saturdays and Sundays?', zh: '你妈妈周六周日都工作吗？', icon: '💼' },
    { id: 'u3_s7', unit: 3, kind: 'sentence', en: 'Yes, she does.', zh: '是的，都工作。', icon: '✅' },

    // ================= UNIT 4 (11 items) =================
    { id: 'u4_exercise', unit: 4, kind: 'phrase', en: 'Exercise every day.', zh: '每天锻炼。', icon: '🏃', category: 'health' },
    { id: 'u4_eat_healthy', unit: 4, kind: 'phrase', en: 'Eat healthy food.', zh: '吃健康的食物。', icon: '🥗', category: 'health' },
    { id: 'u4_drink_water', unit: 4, kind: 'phrase', en: 'Drink enough water.', zh: '喝足够的水。', icon: '💧', category: 'health' },
    { id: 'u4_get_sleep', unit: 4, kind: 'phrase', en: 'Get enough sleep.', zh: '得到充足的睡眠。', icon: '😴', category: 'health' },
    { id: 'u4_check_phone', unit: 4, kind: 'phrase', en: 'check your phone', zh: '查看你的手机', icon: '📱', category: 'habit' },
    { id: 'u4_less_candy', unit: 4, kind: 'phrase', en: 'eat less candy', zh: '少吃糖果', icon: '🍬', category: 'habit' },
    { id: 'u4_rest_eyes', unit: 4, kind: 'phrase', en: 'rest your eyes', zh: '放松你的眼睛', icon: '👀', category: 'habit' },
    { id: 'u4_brush_teeth', unit: 4, kind: 'phrase', en: 'brush your teeth', zh: '刷你的牙齿', icon: '🪥', category: 'habit' },
    { id: 'u4_s1', unit: 4, kind: 'sentence', en: 'How can we stay healthy?', zh: '我们怎么才能保持健康？', icon: '💚' },
    { id: 'u4_s2', unit: 4, kind: 'sentence', en: "Can I play on Mum's phone?", zh: '我可以玩玩妈妈的手机吗？', icon: '📱' },
    { id: 'u4_s3', unit: 4, kind: 'sentence', en: "No, you shouldn't play on the phone so often.", zh: '不，你不应该总是玩手机。', icon: '⏰' },

    // ================= UNIT 5 (14 items) =================
    { id: 'u5_beef', unit: 5, kind: 'word', en: 'beef', zh: '牛肉', icon: '🥩', category: 'food' },
    { id: 'u5_ice_cream', unit: 5, kind: 'word', en: 'ice cream', zh: '冰激淋', icon: '🍦', category: 'food' },
    { id: 'u5_tea', unit: 5, kind: 'word', en: 'tea', zh: '茶叶，茶水', icon: '🍵', category: 'food' },
    { id: 'u5_dumplings', unit: 5, kind: 'word', en: 'dumplings', zh: '饺子；汤圆', icon: '🥟', category: 'food' },
    { id: 'u5_hamburger', unit: 5, kind: 'word', en: 'hamburger', zh: '汉堡包', icon: '🍔', category: 'food' },
    { id: 'u5_seed', unit: 5, kind: 'word', en: 'seed', zh: '种子；籽', icon: '🌰', category: 'plant' },
    { id: 'u5_stem', unit: 5, kind: 'word', en: 'stem', zh: '(花草的)茎，梗，柄', icon: '🌿', category: 'plant' },
    { id: 'u5_root', unit: 5, kind: 'word', en: 'root', zh: '根，根茎', icon: '🌱', category: 'plant' },
    { id: 'u5_s1', unit: 5, kind: 'sentence', en: 'What would you like to eat?', zh: '你想吃些什么？', icon: '🍽️' },
    { id: 'u5_s2', unit: 5, kind: 'sentence', en: "I'd like some beef and rice.", zh: '我想吃牛肉和米饭。', icon: '🍛' },
    { id: 'u5_s3', unit: 5, kind: 'sentence', en: 'Would you like some chicken soup, too?', zh: '你还想喝鸡汤吗？', icon: '🍲' },
    { id: 'u5_s4', unit: 5, kind: 'sentence', en: 'Yes, please.', zh: '是的，请（给我鸡汤）。', icon: '😋' },
    { id: 'u5_s5', unit: 5, kind: 'sentence', en: 'Can I have some ice cream?', zh: '我能来点冰淇淋吗？', icon: '🍦' },
    { id: 'u5_s6', unit: 5, kind: 'sentence', en: 'Sure.', zh: '可以。', icon: '👌' },

    // ================= UNIT 6 (14 items) =================
    { id: 'u6_river', unit: 6, kind: 'word', en: 'river', zh: '河；江', icon: '🏞️', category: 'nature' },
    { id: 'u6_waterfall', unit: 6, kind: 'word', en: 'waterfall', zh: '瀑布', icon: '🌊', category: 'nature' },
    { id: 'u6_forest', unit: 6, kind: 'word', en: 'forest', zh: '森林；林区', icon: '🌲', category: 'nature' },
    { id: 'u6_mountain', unit: 6, kind: 'word', en: 'mountain', zh: '高山；山岳', icon: '⛰️', category: 'nature' },
    { id: 'u6_fog', unit: 6, kind: 'word', en: 'fog', zh: '雾气', icon: '🌫️', category: 'disaster' },
    { id: 'u6_flood', unit: 6, kind: 'word', en: 'flood', zh: '洪水；水灾', icon: '🌊', category: 'disaster' },
    { id: 'u6_fire', unit: 6, kind: 'word', en: 'fire', zh: '火；火灾', icon: '🔥', category: 'disaster' },
    { id: 'u6_snowstorm', unit: 6, kind: 'word', en: 'snowstorm', zh: '大雪，暴雪', icon: '❄️', category: 'disaster' },
    { id: 'u6_s1', unit: 6, kind: 'sentence', en: 'There are many rivers in this nature park.', zh: '这个自然公园有许多河流。', icon: '🏞️' },
    { id: 'u6_s2', unit: 6, kind: 'sentence', en: 'Is there a waterfall in the forest?', zh: '森林里有瀑布吗？', icon: '🌊' },
    { id: 'u6_s3', unit: 6, kind: 'sentence', en: 'Yes, there is.', zh: '是的，这里有。', icon: '✅' },
    { id: 'u6_s4', unit: 6, kind: 'sentence', en: 'Is there a famous mountain in the nature park?', zh: '自然公园有名山吗？', icon: '⛰️' },
    { id: 'u6_s5', unit: 6, kind: 'sentence', en: "No, there isn't.", zh: '不，这里没有。', icon: '❌' },
    { id: 'u6_s6', unit: 6, kind: 'sentence', en: 'There will be heavy rain this afternoon.', zh: '今天下午还将有大雨。', icon: '🌧️' }
  ];

  // Core game vocabulary (includes all single/compound words from Teacher 85 + supportive game words)
  const WORDS = [
    // Unit 1
    { id: 'lovely', teacherId: 'u1_lovely', en: 'lovely', zh: '美丽的；可爱的', phonetic: '/ˈlʌvli/', icon: '💖', unit: 1, tier: 'must', category: 'trait' },
    { id: 'clever', teacherId: 'u1_clever', en: 'clever', zh: '聪明的；聪颖的', phonetic: '/ˈklevə/', icon: '💡', unit: 1, tier: 'must', category: 'trait' },
    { id: 'young', teacherId: 'u1_young', en: 'young', zh: '幼小的；年轻的', phonetic: '/jʌŋ/', icon: '🌱', unit: 1, tier: 'must', category: 'trait' },
    { id: 'hard_working', teacherId: 'u1_hard_working', en: 'hard-working', zh: '工作努力的；辛勤的', phonetic: '/ˌhɑːdˈwɜːkɪŋ/', icon: '🔥', unit: 1, tier: 'must', category: 'trait' },
    { id: 'strong', en: 'strong', zh: '强壮的', phonetic: '/strɒŋ/', icon: '💪', unit: 1, tier: 'must', category: 'trait' },
    { id: 'robot', teacherId: 'u1_make_a_robot', en: 'robot', zh: '机器人', phonetic: '/ˈrəʊbɒt/', icon: '🤖', unit: 1, tier: 'must', category: 'ability' },
    { id: 'piano', teacherId: 'u1_play_the_piano', en: 'piano', zh: '钢琴', phonetic: '/piˈænəʊ/', icon: '🎹', unit: 1, tier: 'must', category: 'ability' },
    { id: 'chess', teacherId: 'u1_play_chinese_chess', en: 'chess', zh: '象棋', phonetic: '/tʃes/', icon: '♟️', unit: 1, tier: 'must', category: 'ability' },
    { id: 'festival', en: 'festival', zh: '节日', phonetic: '/ˈfestɪvl/', icon: '🎪', unit: 1, tier: 'understand', category: 'ability' },
    { id: 'football', en: 'football', zh: '足球', phonetic: '/ˈfʊtbɔːl/', icon: '⚽', unit: 1, tier: 'understand', category: 'ability' },

    // Unit 2
    { id: 'sad', teacherId: 'u2_sad', en: 'sad', zh: '悲哀的；难过的', phonetic: '/sæd/', icon: '😢', unit: 2, tier: 'must', category: 'feeling' },
    { id: 'worried', teacherId: 'u2_worried', en: 'worried', zh: '担心的；担忧的', phonetic: '/ˈwʌrid/', icon: '😟', unit: 2, tier: 'must', category: 'feeling' },
    { id: 'excited', teacherId: 'u2_excited', en: 'excited', zh: '激动的；兴奋的', phonetic: '/ɪkˈsaɪtɪd/', icon: '🤩', unit: 2, tier: 'must', category: 'feeling' },
    { id: 'angry', teacherId: 'u2_angry', en: 'angry', zh: '愤怒的，生气的', phonetic: '/ˈæŋɡri/', icon: '😠', unit: 2, tier: 'must', category: 'feeling' },
    { id: 'happy', en: 'happy', zh: '开心的', phonetic: '/ˈhæpi/', icon: '😊', unit: 2, tier: 'understand', category: 'feeling' },

    // Unit 3
    { id: 'monday', teacherId: 'u3_monday', en: 'Monday', zh: '星期一', phonetic: '/ˈmʌndeɪ/', icon: '📅', unit: 3, tier: 'must', category: 'day' },
    { id: 'tuesday', teacherId: 'u3_tuesday', en: 'Tuesday', zh: '星期二', phonetic: '/ˈtjuːzdeɪ/', icon: '📅', unit: 3, tier: 'must', category: 'day' },
    { id: 'wednesday', teacherId: 'u3_wednesday', en: 'Wednesday', zh: '星期三', phonetic: '/ˈwenzdeɪ/', icon: '📅', unit: 3, tier: 'must', category: 'day' },
    { id: 'thursday', teacherId: 'u3_thursday', en: 'Thursday', zh: '星期四', phonetic: '/ˈθɜːzdeɪ/', icon: '📅', unit: 3, tier: 'must', category: 'day' },
    { id: 'friday', teacherId: 'u3_friday', en: 'Friday', zh: '星期五', phonetic: '/ˈfraɪdeɪ/', icon: '📅', unit: 3, tier: 'must', category: 'day' },
    { id: 'saturday', teacherId: 'u3_saturday', en: 'Saturday', zh: '星期六', phonetic: '/ˈsætədeɪ/', icon: '🎉', unit: 3, tier: 'must', category: 'day' },
    { id: 'sunday', teacherId: 'u3_sunday', en: 'Sunday', zh: '星期日', phonetic: '/ˈsʌndeɪ/', icon: '☀️', unit: 3, tier: 'must', category: 'day' },
    { id: 'homework', teacherId: 'u3_homework', en: 'homework', zh: '家庭作业', phonetic: '/ˈhəʊmwɜːk/', icon: '📝', unit: 3, tier: 'must', category: 'routine' },

    // Unit 4
    { id: 'exercise', teacherId: 'u4_exercise', en: 'exercise', zh: '锻炼', phonetic: '/ˈeksəsaɪz/', icon: '🏃', unit: 4, tier: 'must', category: 'health' },
    { id: 'healthy', teacherId: 'u4_eat_healthy', en: 'healthy', zh: '健康的', phonetic: '/ˈhelθi/', icon: '💚', unit: 4, tier: 'must', category: 'health' },
    { id: 'sleep', teacherId: 'u4_get_sleep', en: 'sleep', zh: '睡眠', phonetic: '/sliːp/', icon: '😴', unit: 4, tier: 'must', category: 'health' },
    { id: 'candy', teacherId: 'u4_less_candy', en: 'candy', zh: '糖果', phonetic: '/ˈkændi/', icon: '🍬', unit: 4, tier: 'must', category: 'habit' },
    { id: 'phone', teacherId: 'u4_check_phone', en: 'phone', zh: '手机', phonetic: '/fəʊn/', icon: '📱', unit: 4, tier: 'must', category: 'habit' },
    { id: 'teeth', teacherId: 'u4_brush_teeth', en: 'teeth', zh: '牙齿', phonetic: '/tiːθ/', icon: '🪥', unit: 4, tier: 'must', category: 'habit' },

    // Unit 5 (Food & Plants)
    { id: 'beef', teacherId: 'u5_beef', en: 'beef', zh: '牛肉', phonetic: '/biːf/', icon: '🥩', unit: 5, tier: 'must', category: 'food' },
    { id: 'ice_cream', teacherId: 'u5_ice_cream', en: 'ice cream', zh: '冰激淋', phonetic: '/aɪs kriːm/', icon: '🍦', unit: 5, tier: 'must', category: 'food' },
    { id: 'tea', teacherId: 'u5_tea', en: 'tea', zh: '茶叶，茶水', phonetic: '/tiː/', icon: '🍵', unit: 5, tier: 'must', category: 'food' },
    { id: 'dumplings', teacherId: 'u5_dumplings', en: 'dumplings', zh: '饺子；汤圆', phonetic: '/ˈdʌmplɪŋz/', icon: '🥟', unit: 5, tier: 'must', category: 'food' },
    { id: 'hamburger', teacherId: 'u5_hamburger', en: 'hamburger', zh: '汉堡包', phonetic: '/ˈhæmbɜːɡə/', icon: '🍔', unit: 5, tier: 'must', category: 'food' },
    { id: 'rice', en: 'rice', zh: '米饭', phonetic: '/raɪs/', icon: '🍚', unit: 5, tier: 'must', category: 'food' },
    { id: 'chicken', en: 'chicken', zh: '鸡肉', phonetic: '/ˈtʃɪkɪn/', icon: '🍗', unit: 5, tier: 'understand', category: 'food' },
    { id: 'soup', en: 'soup', zh: '汤', phonetic: '/suːp/', icon: '🍲', unit: 5, tier: 'understand', category: 'food' },
    { id: 'bread', en: 'bread', zh: '面包', phonetic: '/bred/', icon: '🍞', unit: 5, tier: 'understand', category: 'food' },
    { id: 'milk', en: 'milk', zh: '牛奶', phonetic: '/mɪlk/', icon: '🥛', unit: 5, tier: 'understand', category: 'food' },
    { id: 'vegetables', en: 'vegetables', zh: '蔬菜', phonetic: '/ˈvedʒtəblz/', icon: '🥦', unit: 5, tier: 'understand', category: 'food' },
    { id: 'fruit', en: 'fruit', zh: '水果', phonetic: '/fruːt/', icon: '🍎', unit: 5, tier: 'understand', category: 'food' },
    { id: 'sandwich', en: 'sandwich', zh: '三明治', phonetic: '/ˈsænwɪtʃ/', icon: '🥪', unit: 5, tier: 'understand', category: 'food' },
    { id: 'salad', en: 'salad', zh: '沙拉', phonetic: '/ˈsæləd/', icon: '🥗', unit: 5, tier: 'understand', category: 'food' },
    { id: 'fish', en: 'fish', zh: '鱼', phonetic: '/fɪʃ/', icon: '🐟', unit: 5, tier: 'understand', category: 'food' },
    { id: 'hungry', en: 'hungry', zh: '饿的', phonetic: '/ˈhʌŋɡri/', icon: '🍽️', unit: 5, tier: 'understand', category: 'feeling' },
    { id: 'delicious', en: 'delicious', zh: '美味的', phonetic: '/dɪˈlɪʃəs/', icon: '😋', unit: 5, tier: 'understand', category: 'taste' },
    { id: 'seed', teacherId: 'u5_seed', en: 'seed', zh: '种子；籽', phonetic: '/siːd/', icon: '🌰', unit: 5, tier: 'must', category: 'plant' },
    { id: 'stem', teacherId: 'u5_stem', en: 'stem', zh: '茎，梗，柄', phonetic: '/stem/', icon: '🌿', unit: 5, tier: 'must', category: 'plant' },
    { id: 'root', teacherId: 'u5_root', en: 'root', zh: '根，根茎', phonetic: '/ruːt/', icon: '🌱', unit: 5, tier: 'must', category: 'plant' },
    { id: 'leaf', en: 'leaf', zh: '叶子', phonetic: '/liːf/', icon: '🍃', unit: 5, tier: 'understand', category: 'plant' },
    { id: 'flower', en: 'flower', zh: '花', phonetic: '/ˈflaʊə/', icon: '🌻', unit: 5, tier: 'understand', category: 'plant' },

    // Unit 6 (Nature & Extreme Weather)
    { id: 'river', teacherId: 'u6_river', en: 'river', zh: '河；江', phonetic: '/ˈrɪvə/', icon: '🏞️', unit: 6, tier: 'must', category: 'nature' },
    { id: 'waterfall', teacherId: 'u6_waterfall', en: 'waterfall', zh: '瀑布', phonetic: '/ˈwɔːtəfɔːl/', icon: '🌊', unit: 6, tier: 'must', category: 'nature' },
    { id: 'forest', teacherId: 'u6_forest', en: 'forest', zh: '森林；林区', phonetic: '/ˈfɒrɪst/', icon: '🌲', unit: 6, tier: 'must', category: 'nature' },
    { id: 'mountain', teacherId: 'u6_mountain', en: 'mountain', zh: '高山；山岳', phonetic: '/ˈmaʊntɪn/', icon: '⛰️', unit: 6, tier: 'must', category: 'nature' },
    { id: 'fog', teacherId: 'u6_fog', en: 'fog', zh: '雾气', phonetic: '/fɒɡ/', icon: '🌫️', unit: 6, tier: 'must', category: 'disaster' },
    { id: 'flood', teacherId: 'u6_flood', en: 'flood', zh: '洪水；水灾', icon: '🌊', phonetic: '/flʌd/', unit: 6, tier: 'must', category: 'disaster' },
    { id: 'fire', teacherId: 'u6_fire', en: 'fire', zh: '火；火灾', phonetic: '/ˈfaɪə/', icon: '🔥', unit: 6, tier: 'must', category: 'disaster' },
    { id: 'snowstorm', teacherId: 'u6_snowstorm', en: 'snowstorm', zh: '大雪，暴雪', phonetic: '/ˈsnəʊstɔːm/', icon: '❄️', unit: 6, tier: 'must', category: 'disaster' },
    { id: 'bridge', en: 'bridge', zh: '桥', phonetic: '/brɪdʒ/', icon: '🌉', unit: 6, tier: 'understand', category: 'nature' },
    { id: 'lake', en: 'lake', zh: '湖泊', phonetic: '/leɪk/', icon: '💧', unit: 6, tier: 'understand', category: 'nature' },
    { id: 'tree', en: 'tree', zh: '树', phonetic: '/triː/', icon: '🌳', unit: 6, tier: 'understand', category: 'nature' },
    { id: 'rainy', en: 'rainy', zh: '下雨的', phonetic: '/ˈreɪni/', icon: '🌧️', unit: 6, tier: 'understand', category: 'weather' },
    { id: 'sunny', en: 'sunny', zh: '晴朗的', phonetic: '/ˈsʌni/', icon: '☀️', unit: 6, tier: 'understand', category: 'weather' },
    { id: 'windy', en: 'windy', zh: '有风的', phonetic: '/ˈwɪndi/', icon: '🌬️', unit: 6, tier: 'understand', category: 'weather' },

    // Natural Home / Game Exposure
    { id: 'bed', en: 'bed', zh: '床', phonetic: '/bed/', icon: '🛏️', unit: 4, tier: 'exposure', category: 'home' },
    { id: 'table', en: 'table', zh: '桌子', phonetic: '/ˈteɪbl/', icon: '🪑', unit: 4, tier: 'exposure', category: 'home' },
    { id: 'clock', en: 'clock', zh: '时钟', phonetic: '/klɒk/', icon: '🕰️', unit: 4, tier: 'exposure', category: 'home' },
    { id: 'plant', en: 'plant', zh: '植物', phonetic: '/plɑːnt/', icon: '🪴', unit: 5, tier: 'exposure', category: 'plant' },
    { id: 'house', en: 'house', zh: '房屋', phonetic: '/haʊs/', icon: '🏡', unit: 4, tier: 'exposure', category: 'home' },
    { id: 'bottle', en: 'bottle', zh: '瓶子', phonetic: '/ˈbɒtl/', icon: '🍾', unit: 5, tier: 'exposure', category: 'home' },
    { id: 'treasure', en: 'treasure', zh: '宝藏', phonetic: '/ˈtreʒə/', icon: '💎', unit: 6, tier: 'exposure', category: 'adventure' },
    { id: 'island', en: 'island', zh: '岛屿', phonetic: '/ˈaɪlənd/', icon: '🏝️', unit: 6, tier: 'exposure', category: 'adventure' },
    { id: 'sweet', en: 'sweet', zh: '甜的', phonetic: '/swiːt/', icon: '🍯', unit: 5, tier: 'exposure', category: 'taste' },
    { id: 'cook', en: 'cook', zh: '烹饪', phonetic: '/kʊk/', icon: '🍳', unit: 5, tier: 'exposure', category: 'action' },
    { id: 'sing', en: 'sing', zh: '唱歌', phonetic: '/sɪŋ/', icon: '🎤', unit: 1, tier: 'exposure', category: 'action' },
    { id: 'kind', en: 'kind', zh: '善良的', phonetic: '/kaɪnd/', icon: '🌸', unit: 1, tier: 'exposure', category: 'trait' },
    { id: 'helpful', en: 'helpful', zh: '乐于助人的', phonetic: '/ˈhelpfl/', icon: '🤝', unit: 1, tier: 'exposure', category: 'trait' },
    { id: 'funny', en: 'funny', zh: '有趣的', phonetic: '/ˈfʌni/', icon: '😄', unit: 1, tier: 'exposure', category: 'trait' }
  ];

  const WORD_BY_ID = {};
  const WORD_BY_LOWER = {};
  const TEACHER_BY_ID = {};

  TEACHER_85.forEach((item) => {
    TEACHER_BY_ID[item.id] = item;
  });

  WORDS.forEach((w) => {
    WORD_BY_ID[w.id] = w;
    WORD_BY_LOWER[w.en.toLowerCase()] = w;
    if (w.en === 'vegetables') WORD_BY_LOWER['vegetable'] = w;
    if (w.en === 'dumplings') WORD_BY_LOWER['dumpling'] = w;
    if (w.en === 'leaf') WORD_BY_LOWER['leaves'] = w;
    if (w.en === 'seed') WORD_BY_LOWER['seeds'] = w;
    if (w.en === 'root') WORD_BY_LOWER['roots'] = w;
    if (w.en === 'flower') WORD_BY_LOWER['flowers'] = w;
    if (w.en === 'tree') WORD_BY_LOWER['trees'] = w;
    if (w.en === 'river') WORD_BY_LOWER['rivers'] = w;
    if (w.en === 'robot') WORD_BY_LOWER['robots'] = w;
    if (w.en === 'Wednesday') WORD_BY_LOWER['wednesdays'] = w;
    if (w.en === 'Saturday') WORD_BY_LOWER['saturdays'] = w;
    if (w.en === 'Sunday') WORD_BY_LOWER['sundays'] = w;
    if (w.en === 'ice cream') {
      WORD_BY_LOWER['ice'] = w;
      WORD_BY_LOWER['cream'] = w;
    }
  });

  const EXTRA_GLOSSARY = {
    hello: '你好', welcome: '欢迎', star: '星星', ok: '还好吗',
    tall: '高的', good: '擅长的/好的', jump: '跳', rope: '绳子',
    chinese: '语文/中国的', maths: '数学', music: '音乐', pe: '体育课',
    make: '制作', play: '弹奏/玩', talk: '交谈', parents: '父母',
    teacher: '老师', help: '帮助', listen: '倾听', friend: '朋友',
    share: '分享', ideas: '想法/观点', matter: '事情/问题', important: '重要的',
    need: '需要', favourite: '最喜欢的', school: '学校', usually: '通常',
    weekend: '周末', sometimes: '有时候', dad: '爸爸', mother: '妈妈',
    work: '工作', does: '做(三单)', tidies: '整理(三单)', room: '房间',
    pipa: '琵琶', lessons: '课程', washes: '洗(三单)', clothes: '衣服',
    every: '每个', day: '天', eat: '吃', food: '食物', drink: '喝',
    enough: '足够的', water: '水', get: '得到', check: '查看',
    less: '更少', rest: '放松/休息', eyes: '眼睛', brush: '刷',
    stay: '保持', shouldn: '不应该', often: '经常', sure: '可以/当然',
    nature: '自然', park: '公园', famous: '著名的', heavy: '大的/猛烈的',
    rain: '雨', afternoon: '下午', find: '找到', move: '搬动', rocks: '石头',
    run: '奔跑', fast: '快地', please: '请', thanks: '谢谢', like: '想要/喜欢',
    some: '一些', would: '想要', can: '能够/会', secret: '秘密', cave: '山洞',
    egg: '精灵蛋', map: '地图', key: '钥匙', wood: '木材', stone: '石头'
  };

  function lookupWord(token) {
    if (!token) return null;
    const clean = token.toLowerCase().replace(/[^a-z-]/g, '');
    if (WORD_BY_LOWER[clean]) return WORD_BY_LOWER[clean];
    if (EXTRA_GLOSSARY[clean]) {
      return { id: null, en: clean, zh: EXTRA_GLOSSARY[clean], tier: 'exposure' };
    }
    return null;
  }

  SI.Curriculum = {
    UNITS,
    TEACHER_85,
    TEACHER_BY_ID,
    WORDS,
    WORD_BY_ID,
    WORD_BY_LOWER,
    lookupWord,
    getWordsByCategory(cat) {
      return WORDS.filter((w) => w.category === cat);
    },
    getWordsByUnit(unit) {
      return WORDS.filter((w) => w.unit === unit);
    },
    getTeacherItemsByUnit(unit) {
      return unit ? TEACHER_85.filter((x) => x.unit === unit) : TEACHER_85;
    }
  };
})(window.StarIsland);
