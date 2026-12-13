/* Almanac: search toggle, header state, reading progress, copy link, view count, and a fresh almanac line when a cached page is served. */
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
