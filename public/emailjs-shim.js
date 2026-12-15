// Drop-in replacement for the EmailJS browser SDK, routed through Web3Forms.
// All existing emailjs.init() / emailjs.send() call sites keep working unchanged.
// Install site-wide via <script src="/emailjs-shim.js" is:inline></script>.
(function () {
	var WEB3FORMS_ACCESS_KEY = 'aaf9fdbd-9d47-456f-a6a8-f0b466e047bf';

	function studentName(p) {
		return p.student_name || p.studentName || p.name || '';
	}
	function studentEmail(p) {
		return p.student_email || p.studentEmail || p.email || p.reply_to || '';
	}

	function normalizeParams(params) {
		var p = params || {};
		var payload = {
			access_key: WEB3FORMS_ACCESS_KEY,
			subject: p.subject || p.title || p.experiment_title || p.quiz_title || 'C00lnerd Submission',
			from_name: p.from_name || studentName(p) || 'C00lnerd Website',
			name: studentName(p) || p.from_name || '',
			email: studentEmail(p) || p.from_email || '',
			replyto: studentEmail(p) || p.from_email || '',
			message: p.message || p.results || ''
		};

		// Pass through every original field so no data is lost in the notification.
		for (var key in p) {
			if (Object.prototype.hasOwnProperty.call(p, key) && payload[key] === undefined) {
				payload[key] = p[key];
			}
		}

		// Fallback body if the caller didn't supply a message.
		if (!payload.message) {
			var lines = [];
			for (var k in payload) {
				if (k !== 'access_key' && Object.prototype.hasOwnProperty.call(payload, k)) {
					lines.push(k + ': ' + payload[k]);
				}
			}
			payload.message = lines.join('\n');
		}
		return payload;
	}

	var emailjsShim = {
		init: function () {
			return true;
		},

		// Signature-compatible with emailjs.send(serviceId, templateId, params[, publicKey]).
		send: function (serviceId, templateId, params) {
			return fetch('https://api.web3forms.com/submit', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Accept': 'application/json'
				},
				body: JSON.stringify(normalizeParams(params))
			})
				.then(function (res) { return res.json(); })
				.then(function (data) {
					if (!data.success) {
						var err = new Error(data.message || 'Web3Forms submission failed');
						err.text = data.message || 'Web3Forms submission failed';
						throw err;
					}
					// Match the EmailJS response shape callers inspect (status/text).
					return { status: 200, text: 'OK' };
				});
		},

		sendForm: function (serviceId, templateId, form) {
			var params = {};
			try {
				new FormData(form).forEach(function (value, key) {
					params[key] = value;
				});
			} catch (e) {}
			return this.send(serviceId, templateId, params);
		}
	};

	// Non-writable so the real EmailJS CDN script (if it still loads on some pages)
	// can't overwrite the shim regardless of script order.
	try {
		Object.defineProperty(window, 'emailjs', {
			value: emailjsShim,
			writable: false,
			configurable: false
		});
	} catch (e) {
		try { window.emailjs = emailjsShim; } catch (ignore) {}
	}
})();
