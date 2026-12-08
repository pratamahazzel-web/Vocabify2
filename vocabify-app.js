/**
 * Vocabify Static Application Core (Pure HTML/CSS/JS)
 * Manages local accounts, quiz progress history in localStorage, and shared UI shell.
 */
(function (window) {
    'use strict';

    var KEYS = {
        USERS: 'vocabify_static_users',
        SESSION: 'vocabify_static_session',
        REMEMBER: 'vocabify_static_remember',
        LAST_RESULT: 'vocabify_static_last_result',
        HISTORY: 'vocabify_static_history'
    };

    function safeParse(raw, fallback) {
        try {
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getParam(name, fallback) {
        var params = new URLSearchParams(window.location.search);
        var val = params.get(name);
        return val !== null && val !== '' ? val : (fallback !== undefined ? fallback : '');
    }

    function formatDuration(seconds) {
        var total = Math.max(0, parseInt(seconds, 10) || 0);
        if (total < 60) {
            return total + ' dtk';
        }
        var mins = Math.floor(total / 60);
        var secs = total % 60;
        return mins + ' mnt ' + secs + ' dtk';
    }

    function ensureSeedUsers() {
        var existing = safeParse(localStorage.getItem(KEYS.USERS), null);
        if (!Array.isArray(existing) || existing.length === 0) {
            var seeded = [
                {
                    id: 1,
                    username: 'nabilah',
                    email: 'nabilah@vocabify.id',
                    password: 'password123',
                    full_name: 'Nabilah A.',
                    created_at: new Date().toISOString()
                }
            ];
            localStorage.setItem(KEYS.USERS, JSON.stringify(seeded));
            return seeded;
        }
        return existing;
    }

    function ensureSeedHistory() {
        var existing = safeParse(localStorage.getItem(KEYS.HISTORY), null);
        if (existing === null) {
            var now = new Date();
            var sampleDate = new Date(now.getTime() - 86400000);
            var seeded = [
                {
                    id: 1001,
                    user_id: 1,
                    type: 'quiz',
                    type_label: 'Quiz Pilihan Ganda',
                    category_id: 1,
                    category_name: 'Daily Conversation',
                    level_id: 1,
                    level_name: 'Beginner (Dasar)',
                    total_questions: 5,
                    correct_answers: 4,
                    wrong_answers: 1,
                    score: 80,
                    duration_seconds: 48,
                    wrong_items: [],
                    created_at: sampleDate.toISOString()
                }
            ];
            localStorage.setItem(KEYS.HISTORY, JSON.stringify(seeded));
            return seeded;
        }
        return Array.isArray(existing) ? existing : [];
    }

    /* ======================== AUTH ======================== */
    var VocabifyAuth = {
        getUsers: function () {
            return ensureSeedUsers();
        },

        currentUser: function () {
            var session = safeParse(localStorage.getItem(KEYS.SESSION), null);
            if (!session || !session.id) return null;
            return session;
        },

        getRememberedUsername: function () {
            return localStorage.getItem(KEYS.REMEMBER) || '';
        },

        login: function (identifier, password, remember) {
            var idTrim = String(identifier || '').trim().toLowerCase();
            var pass = String(password || '');
            if (!idTrim || !pass) {
                return { ok: false, error: 'Mohon isi username / email dan password.' };
            }

            var users = ensureSeedUsers();
            var found = null;
            for (var i = 0; i < users.length; i++) {
                var u = users[i];
                if (
                    String(u.username).toLowerCase() === idTrim ||
                    String(u.email).toLowerCase() === idTrim
                ) {
                    found = u;
                    break;
                }
            }

            if (!found || found.password !== pass) {
                return { ok: false, error: 'Username / email atau password tidak cocok.' };
            }

            var sessionUser = {
                id: found.id,
                username: found.username,
                email: found.email,
                full_name: found.full_name || found.username
            };
            localStorage.setItem(KEYS.SESSION, JSON.stringify(sessionUser));

            if (remember) {
                localStorage.setItem(KEYS.REMEMBER, found.username);
            } else {
                localStorage.removeItem(KEYS.REMEMBER);
            }

            return { ok: true, user: sessionUser };
        },

        register: function (username, email, password) {
            var uname = String(username || '').trim();
            var mail = String(email || '').trim().toLowerCase();
            var pass = String(password || '');

            if (!uname || !mail || !pass) {
                return { ok: false, error: 'Semua kolom wajib diisi.' };
            }
            if (!/^[a-zA-Z0-9_]{3,30}$/.test(uname)) {
                return { ok: false, error: 'Username harus 3-30 karakter (huruf, angka, atau underscore).' };
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
                return { ok: false, error: 'Format email tidak valid.' };
            }
            if (pass.length < 8 || !/[a-zA-Z]/.test(pass) || !/[0-9]/.test(pass)) {
                return { ok: false, error: 'Password minimal 8 karakter dan wajib mengandung huruf serta angka.' };
            }

            var users = ensureSeedUsers();
            var maxId = 0;
            for (var i = 0; i < users.length; i++) {
                if (users[i].id > maxId) maxId = users[i].id;
                if (String(users[i].username).toLowerCase() === uname.toLowerCase()) {
                    return { ok: false, error: 'Username sudah terdaftar. Silakan gunakan username lain.' };
                }
                if (String(users[i].email).toLowerCase() === mail) {
                    return { ok: false, error: 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.' };
                }
            }

            var newUser = {
                id: maxId + 1,
                username: uname,
                email: mail,
                password: pass,
                full_name: uname,
                created_at: new Date().toISOString()
            };
            users.push(newUser);
            localStorage.setItem(KEYS.USERS, JSON.stringify(users));

            var sessionUser = {
                id: newUser.id,
                username: newUser.username,
                email: newUser.email,
                full_name: newUser.full_name
            };
            localStorage.setItem(KEYS.SESSION, JSON.stringify(sessionUser));
            return { ok: true, user: sessionUser };
        },

        logout: function (redirectTo) {
            localStorage.removeItem(KEYS.SESSION);
            if (redirectTo !== false) {
                window.location.href = redirectTo || 'login.html';
            }
        }
    };

    /* ======================== PROGRESS ======================== */
    var VocabifyProgress = {
        saveResult: function (payload) {
            var user = VocabifyAuth.currentUser();
            var record = {
                id: Date.now(),
                user_id: user ? user.id : null,
                type: payload.type || 'quiz',
                type_label: payload.type_label || (payload.type === 'cloze' ? 'Kata Rumpang' : 'Quiz Pilihan Ganda'),
                category_id: Number(payload.category_id) || 1,
                category_name: payload.category_name || 'Daily Conversation',
                level_id: Number(payload.level_id) || 1,
                level_name: payload.level_name || 'Beginner (Dasar)',
                total_questions: Number(payload.total_questions) || 0,
                correct_answers: Number(payload.correct_answers) || 0,
                wrong_answers: Number(payload.wrong_answers) || 0,
                score: Number(payload.score) || 0,
                duration_seconds: Number(payload.duration_seconds) || 0,
                wrong_items: Array.isArray(payload.wrong_items) ? payload.wrong_items : [],
                created_at: new Date().toISOString()
            };

            localStorage.setItem(KEYS.LAST_RESULT, JSON.stringify(record));

            var savedToAccount = false;
            if (user) {
                var history = ensureSeedHistory();
                history.unshift(record);
                if (history.length > 50) {
                    history = history.slice(0, 50);
                }
                localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
                savedToAccount = true;
            }

            return { savedToAccount: savedToAccount, record: record };
        },

        getLastResult: function () {
            return safeParse(localStorage.getItem(KEYS.LAST_RESULT), null);
        },

        getUserHistory: function (userId) {
            if (!userId) return [];
            var history = ensureSeedHistory();
            return history.filter(function (row) {
                return Number(row.user_id) === Number(userId);
            });
        }
    };

    /* ======================== DATA HELPERS ======================== */
    function getFilteredData(categoryId, levelId) {
        var data = window.VOCABIFY_DATA || {
            categories: [],
            levels: [],
            vocabularies: [],
            quiz_questions: [],
            cloze_questions: []
        };

        var catId = parseInt(categoryId, 10) || (data.categories[0] ? data.categories[0].id : 1);
        var lvlId = parseInt(levelId, 10) || 0;

        var category = null;
        for (var i = 0; i < data.categories.length; i++) {
            if (Number(data.categories[i].id) === catId) {
                category = data.categories[i];
                break;
            }
        }
        if (!category && data.categories.length > 0) {
            category = data.categories[0];
            catId = category.id;
        }

        var level = null;
        if (lvlId > 0) {
            for (var j = 0; j < data.levels.length; j++) {
                if (Number(data.levels[j].id) === lvlId) {
                    level = data.levels[j];
                    break;
                }
            }
        }

        function filterWithFallback(list) {
            var byCat = list.filter(function (item) {
                return Number(item.category_id) === catId;
            });
            if (lvlId > 0) {
                var byLvl = byCat.filter(function (item) {
                    return Number(item.difficulty_level_id) === lvlId;
                });
                if (byLvl.length > 0) return byLvl;
            }
            return byCat;
        }

        return {
            category: category,
            level: level,
            vocabs: filterWithFallback(data.vocabularies || []),
            quizzes: filterWithFallback(data.quiz_questions || []),
            clozes: filterWithFallback(data.cloze_questions || [])
        };
    }

    /* ======================== UI SHELL ======================== */
    var VocabifyUI = {
        escapeHtml: escapeHtml,
        getParam: getParam,
        formatDuration: formatDuration,
        getFilteredData: getFilteredData,

        renderBrandLogoHTML: function (large, href) {
            var target = href || 'index.html';
            var cls = large ? 'brand-logo brand-logo--lg' : 'brand-logo';
            return (
                '<a href="' + escapeHtml(target) + '" class="' + cls + '">' +
                '<img src="assets/figma/logo-vocabify.png" alt="Vocabify Logo">' +
                '<div>' +
                '<div class="brand-title">Vocab<span>ify</span></div>' +
                '<div class="brand-sub">VOCABULARY LAB</div>' +
                '</div>' +
                '</a>'
            );
        },

        renderAmicoHTML: function () {
            return (
                '<div class="amico-illustration vfx-float" aria-hidden="true">' +
                '<img src="assets/figma/amico-floor.svg" alt="" style="left:12px; bottom:4px; width:370px;">' +
                '<img src="assets/figma/amico-shadows.svg" alt="" style="left:36px; bottom:12px; width:320px;">' +
                '<img src="assets/figma/amico-backpack.svg" alt="" style="left:14px; bottom:24px; width:96px;">' +
                '<img src="assets/figma/amico-book.svg" alt="" style="right:20px; bottom:26px; width:96px;">' +
                '<img src="assets/figma/amico-book1.svg" alt="" style="right:36px; bottom:74px; width:74px;">' +
                '<img src="assets/figma/amico-character.svg" alt="" style="left:72px; bottom:22px; width:246px;">' +
                '<img src="assets/figma/amico-paper.svg" alt="" style="left:118px; bottom:116px; width:136px;">' +
                '<img src="assets/figma/amico-pencil.svg" alt="" style="right:76px; bottom:148px; width:46px;">' +
                '<img src="assets/figma/amico-bubble.svg" alt="" style="left:12px; top:26px; width:112px;">' +
                '<img src="assets/figma/amico-lamp.svg" alt="" style="right:8px; top:14px; width:92px;">' +
                '</div>'
            );
        },

        renderAppShell: function (options) {
            var opts = options || {};
            var activeNav = opts.activeNav || 'beranda';
            var pageTitle = opts.pageTitle || 'Learning Space';
            var wide = Boolean(opts.wide);
            var contentHTML = opts.contentHTML || '';

            document.title = pageTitle + ' — Vocabify';

            var user = VocabifyAuth.currentUser();
            var navItems = [
                { id: 'beranda', label: 'Beranda', href: 'beranda.html', icon: 'assets/figma/nav-beranda.svg' },
                { id: 'vocabulary', label: 'Vocabulary', href: 'vocabulary.html', icon: 'assets/figma/nav-vocabulary.svg' },
                { id: 'flashcard', label: 'Flashcard', href: 'setup.html?feature=flashcard', icon: 'assets/figma/nav-flashcard.svg' },
                { id: 'quiz', label: 'Quiz', href: 'setup.html?feature=quiz', icon: 'assets/figma/nav-quiz.svg' },
                { id: 'kata-rumpang', label: 'Kata rumpang', href: 'setup.html?feature=kata-rumpang', icon: 'assets/figma/nav-rumpang.svg' },
                { id: 'hasil', label: 'Hasil belajar', href: 'hasil.html', icon: 'assets/figma/nav-hasil.svg' }
            ];

            var navHTML = navItems.map(function (item) {
                var isActive = item.id === activeNav ? ' active' : '';
                return (
                    '<a href="' + item.href + '" class="sidebar-link' + isActive + '">' +
                    '<img src="' + item.icon + '" alt="">' +
                    '<span>' + escapeHtml(item.label) + '</span>' +
                    '</a>'
                );
            }).join('');

            var authHeaderHTML = user
                ? (
                    '<div class="sidebar-profile" style="margin:0; padding:6px 14px; display:flex; align-items:center; gap:8px;">' +
                    '<img src="assets/figma/icon-user.svg" alt="" style="width:18px; height:18px;">' +
                    '<span style="font-weight:700; font-size:14px;">' + escapeHtml(user.username) + '</span>' +
                    '</div>'
                )
                : (
                    '<div style="display:flex; align-items:center; gap:10px;">' +
                    '<span class="sidebar-guest-pill" style="margin:0;">Mode Tamu</span>' +
                    '<a href="login.html" class="btn-neo btn-neo--green" style="padding:8px 18px; min-width:auto; font-size:14px;">Masuk</a>' +
                    '</div>'
                );

            var bottomAuthLink = user
                ? (
                    '<button type="button" class="sidebar-link sidebar-link--logout" id="btnAppLogout" style="width:100%; border:none; background:transparent; text-align:left; cursor:pointer; font-family:inherit; font-size:inherit;">' +
                    '<img src="assets/figma/nav-logout.svg" alt="">' +
                    '<span>Logout Account</span>' +
                    '</button>'
                )
                : (
                    '<a href="login.html" class="sidebar-link">' +
                    '<img src="assets/figma/nav-logout.svg" alt="">' +
                    '<span>Login / Daftar</span>' +
                    '</a>'
                );

            var mainClass = wide ? 'app-main app-main--wide' : 'app-main';

            var root = document.getElementById('appRoot') || document.body;
            root.innerHTML =
                '<div class="app-shell">' +
                    '<header class="app-header">' +
                        '<div style="display:flex; align-items:center; gap:12px;">' +
                            '<button type="button" class="mobile-menu-btn" id="btnMobileMenu" aria-label="Toggle Menu">' +
                                '<i class="ph-bold ph-list" style="font-size:22px;"></i>' +
                            '</button>' +
                            VocabifyUI.renderBrandLogoHTML(false, 'beranda.html') +
                        '</div>' +
                        authHeaderHTML +
                    '</header>' +
                    '<div class="app-layout">' +
                        '<aside class="app-sidebar" id="appSidebar">' +
                            '<nav class="sidebar-nav">' + navHTML + '</nav>' +
                            '<div class="sidebar-bottom">' +
                                '<a href="bantuan.html" class="sidebar-link' + (activeNav === 'bantuan' ? ' active' : '') + '">' +
                                    '<img src="assets/figma/nav-help.svg" alt="">' +
                                    '<span>Bantuan</span>' +
                                '</a>' +
                                bottomAuthLink +
                            '</div>' +
                        '</aside>' +
                        '<main class="' + mainClass + '">' +
                            contentHTML +
                        '</main>' +
                    '</div>' +
                '</div>';

            var mobileBtn = document.getElementById('btnMobileMenu');
            var sidebarEl = document.getElementById('appSidebar');
            if (mobileBtn && sidebarEl) {
                mobileBtn.addEventListener('click', function () {
                    sidebarEl.classList.toggle('open');
                });
            }

            var logoutBtn = document.getElementById('btnAppLogout');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', function () {
                    VocabifyAuth.logout('login.html');
                });
            }
        }
    };

    window.VocabifyAuth = VocabifyAuth;
    window.VocabifyProgress = VocabifyProgress;
    window.VocabifyUI = VocabifyUI;
})(window);
