/* Almanac: search toggle, header state, reading progress, copy link, view count, lead photo slideshow, sections easing in, and a fresh almanac line when a cached page is served. */
(function () {
	var btn = document.querySelector('[data-search-toggle]');
	var panel = document.getElementById('site-search');
	if (btn && panel) {
		btn.addEventListener('click', function () {
			var opening = panel.hasAttribute('hidden');
			if (opening) { panel.removeAttribute('hidden'); } else { panel.setAttribute('hidden', ''); }
			btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
			if (opening) {
				var input = panel.querySelector('input[type="search"]');
				if (input) { input.focus(); }
			}
			setScrolled();
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && !panel.hasAttribute('hidden')) {
				panel.setAttribute('hidden', '');
				btn.setAttribute('aria-expanded', 'false');
				btn.focus();
				setScrolled();
			}
		});
	}

	/* Header: solid once the page has moved or the search panel is open. Progress bar on articles. */
	var head = document.querySelector('[data-masthead]');
	var bar = document.querySelector('[data-progress]');
	var story = document.querySelector('.story__body');
	var ticking = false;
	function setScrolled() {
		if (!head) { return; }
		var open = panel && !panel.hasAttribute('hidden');
		head.classList.toggle('is-scrolled', open || window.scrollY > 48);
	}
	function onScroll() {
		ticking = false;
		setScrolled();
		if (bar && story) {
			var rect = story.getBoundingClientRect();
			var total = rect.height - window.innerHeight * 0.6;
			var done = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
			bar.style.transform = 'scaleX(' + done + ')';
		}
	}
	window.addEventListener('scroll', function () {
		if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
	}, { passive: true });
	window.requestAnimationFrame(onScroll);

	/* Copy link */
	var copy = document.querySelector('[data-copy-link]');
	if (copy && navigator.clipboard) {
		copy.addEventListener('click', function () {
			navigator.clipboard.writeText(copy.getAttribute('data-copy-link')).then(function () {
				var label = copy.getAttribute('aria-label');
				copy.setAttribute('data-copied', '');
				copy.setAttribute('aria-label', copy.getAttribute('data-copied-label'));
				window.setTimeout(function () { copy.removeAttribute('data-copied'); copy.setAttribute('aria-label', label); }, 2500);
			});
		});
	} else if (copy) {
		copy.parentNode.hidden = true;
	}

	/* Count one view per story per browser session, after the reader has stayed 5 seconds. */
	if (bar && bar.getAttribute('data-view') && navigator.sendBeacon) {
		var url = bar.getAttribute('data-view');
		var seen = false;
		try { seen = !!window.sessionStorage.getItem(url); } catch (err) { seen = false; }
		if (!seen) {
			window.setTimeout(function () {
				if (document.visibilityState !== 'visible') { return; }
				navigator.sendBeacon(url);
				try { window.sessionStorage.setItem(url, '1'); } catch (err) { /* private mode */ }
			}, 5000);
		}
	}

	var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/* Lead photo slideshow: the gold bar under the photo is the timer, so pausing the bar pauses the show. */
	var hero = document.querySelector('[data-hero]');
	if (hero) {
		var imgs = hero.querySelectorAll('.hero__img');
		var slides = hero.querySelectorAll('.hero__slide');
		var dots = hero.querySelectorAll('[data-hero-go]');
		var text = hero.querySelector('.hero__slides');
		var toggle = hero.querySelector('[data-hero-toggle]');
		var count = slides.length;
		var at = 0;
		var holds = { user: calm };
		var fetchPhoto = function (i) {
			var im = imgs[i];
			if (!im || !im.getAttribute('data-src')) { return; }
			if (im.getAttribute('data-srcset')) { im.srcset = im.getAttribute('data-srcset'); }
			im.src = im.getAttribute('data-src');
			im.removeAttribute('data-src');
			im.removeAttribute('data-srcset');
		};
		var ready = function (i) { return imgs[i] && imgs[i].complete && imgs[i].naturalWidth > 0; };
		var sync = function () {
			var paused = false;
			Object.keys(holds).forEach(function (k) { if (holds[k]) { paused = true; } });
			if (paused) { hero.setAttribute('data-paused', ''); } else { hero.removeAttribute('data-paused'); }
			if (holds.user) { hero.setAttribute('data-user-paused', ''); } else { hero.removeAttribute('data-user-paused'); }
			if (text) { text.setAttribute('aria-live', paused ? 'polite' : 'off'); }
			if (toggle) { toggle.setAttribute('aria-label', toggle.getAttribute(holds.user ? 'data-play-label' : 'data-pause-label')); }
		};
		var hold = function (key, on) { holds[key] = on; sync(); };
		var restartBar = function () {
			var dot = dots[at];
			if (!dot) { return; }
			dot.removeAttribute('aria-current');
			void dot.offsetWidth;
			dot.setAttribute('aria-current', 'true');
		};
		var show = function (i) {
			i = (i + count) % count;
			if (i === at) { restartBar(); return; }
			var prev = at;
			at = i;
			fetchPhoto(i);
			fetchPhoto((i + 1) % count);
			imgs[prev].classList.remove('is-active');
			imgs[prev].classList.add('is-leaving');
			window.setTimeout(function () { if (at !== prev) { imgs[prev].classList.remove('is-leaving'); } }, 1500);
			imgs[i].classList.remove('is-leaving');
			imgs[i].classList.add('is-active');
			for (var k = 0; k < count; k++) {
				slides[k].classList.toggle('is-active', k === i);
				if (dots[k]) { if (k === i) { dots[k].setAttribute('aria-current', 'true'); } else { dots[k].removeAttribute('aria-current'); } }
			}
		};
		hero.addEventListener('animationend', function (e) {
			if (e.animationName !== 'hero-bar') { return; }
			var next = (at + 1) % count;
			/* On a slow connection, wait another turn instead of fading to a photo that has not arrived. */
			if (!ready(next)) { fetchPhoto(next); restartBar(); return; }
			show(next);
		});
		hero.addEventListener('click', function (e) {
			var el = e.target.closest ? e.target.closest('[data-hero-go],[data-hero-prev],[data-hero-next],[data-hero-toggle]') : null;
			if (!el) { return; }
			if (el.hasAttribute('data-hero-go')) { show(parseInt(el.getAttribute('data-hero-go'), 10)); }
			else if (el.hasAttribute('data-hero-prev')) { show(at - 1); }
			else if (el.hasAttribute('data-hero-next')) { show(at + 1); }
			else { hold('user', !holds.user); }
		});
		hero.addEventListener('keydown', function (e) {
			if (e.key === 'ArrowLeft') { show(at - 1); } else if (e.key === 'ArrowRight') { show(at + 1); }
		});
		if (text) {
			/* Pointing at the headline or tabbing through the words holds the slide still. */
			if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
				text.addEventListener('mouseover', function (e) { hold('hover', !!(e.target.closest && e.target.closest('.hero__title, .hero__dek, .hero__cta'))); });
				text.addEventListener('mouseleave', function () { hold('hover', false); });
			}
			text.addEventListener('focusin', function () { hold('focus', true); });
			text.addEventListener('focusout', function () { hold('focus', false); });
		}
		var x0 = null;
		var y0 = null;
		hero.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
		hero.addEventListener('touchend', function (e) {
			if (x0 === null) { return; }
			var dx = e.changedTouches[0].clientX - x0;
			var dy = e.changedTouches[0].clientY - y0;
			x0 = null;
			if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { show(dx < 0 ? at + 1 : at - 1); }
		}, { passive: true });
		document.addEventListener('visibilitychange', function () { hold('hidden', document.visibilityState !== 'visible'); });
		if ('IntersectionObserver' in window) {
			new IntersectionObserver(function (entries) { hold('away', !entries[0].isIntersecting); }, { threshold: 0.15 }).observe(hero);
		}
		var warm = function () { fetchPhoto(1); };
		if (document.readyState === 'complete') { warm(); } else { window.addEventListener('load', warm); }
		sync();
	}

	/* On phones the list of headings starts closed, so the story begins sooner. */
	if (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) {
		Array.prototype.forEach.call(document.querySelectorAll('details.toc[open]'), function (d) { d.removeAttribute('open'); });
	}

	/* Sections below the first screen ease in once as they arrive. */
	if (!calm && 'IntersectionObserver' in window) {
		var blocks = document.querySelectorAll('.front3, .tiles > .wrap, .band > .wrap, .related > .wrap, .newsletter__inner, .listing .cards > .card');
		var seen = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (!en.isIntersecting) { return; }
				en.target.classList.add('is-in');
				seen.unobserve(en.target);
			});
		}, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
		Array.prototype.forEach.call(blocks, function (el) {
			if (el.getBoundingClientRect().top < window.innerHeight * 0.92) { return; }
			el.classList.add('reveal');
			seen.observe(el);
		});
	}

	var line = document.querySelector('[data-almanac-line]');
	if (!line) { return; }
	var time = line.querySelector('[data-part="date"]');
	var now = new Date();
	var pad = function (n) { return (n < 10 ? '0' : '') + n; };
	var iso = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
	if (!time || time.getAttribute('datetime') === iso) { return; }
	try {
		time.textContent = now.toLocaleDateString(document.documentElement.lang || 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/,/g, '');
		time.setAttribute('datetime', iso);

		var d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
		var day = d.getUTCDay() || 7;
		d.setUTCDate(d.getUTCDate() + 4 - day);
		var week = Math.ceil(((d - new Date(Date.UTC(d.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
		var w = line.querySelector('[data-part="week"]');
		if (w) { w.textContent = 'Week ' + week; }

		var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		var marks = [];
		[now.getFullYear(), now.getFullYear() + 1].forEach(function (y) {
			marks.push(
				[new Date(y, 2, 20), 'the spring equinox'],
				[new Date(y, 5, 21), 'the summer solstice'],
				[new Date(y, 8, 22), 'the autumn equinox'],
				[new Date(y, 11, 21), 'the winter solstice']
			);
		});
		var next = marks.filter(function (m) { return m[0] >= today; })[0];
		var days = Math.round((next[0] - today) / 86400000);
		var s = line.querySelector('[data-part="season"]');
		if (s) { s.textContent = days === 0 ? 'Today is ' + next[1] : days + (days === 1 ? ' day to ' : ' days to ') + next[1]; }
	} catch (err) { /* keep the server-rendered line */ }
}());
