
    (function () {
      'use strict';
      var stateLabels = {
        open: 'OPEN', proposed: 'PROPOSED', stalled: 'STALLED',
        resolved_yes: 'RESOLVED · YES', resolved_no: 'RESOLVED · NO',
        unresolved: 'UNRESOLVED', in_appeal: 'IN APPEAL'
      };
      function card(m) {
        var a = document.createElement('a');
        a.className = 'fd-market-card';
        a.href = 'view.html?id=' + encodeURIComponent(m.id);
        var chip = document.createElement('span');
        chip.className = 'fd-chip';
        chip.setAttribute('data-state', m.state);
        chip.textContent = stateLabels[m.state] || m.state;
        var h = document.createElement('h3');
        h.textContent = m.title;
        var meta = document.createElement('p');
        meta.className = 'fd-meta';
        meta.textContent = m.jurisdiction + ' · deadline ' + m.deadline.slice(0, 10);
        a.appendChild(chip); a.appendChild(h); a.appendChild(meta);
        if (m.state === 'open' || m.state === 'stalled') {
          a.appendChild(window.fdMeter(m.totals));
        }
        return a;
      }
      fetch('/data/markets.json').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (data) {
        document.getElementById('data-as-of').textContent = data.data_as_of;
        var counts = { open: 0, proposed: 0, resolved: 0 };
        data.markets.forEach(function (m) {
          var key = m.state.indexOf('resolved') === 0 || m.state === 'unresolved' || m.state === 'in_appeal' ? 'resolved'
            : m.state === 'proposed' ? 'proposed' : 'open';
          counts[key]++;
          document.querySelector('[data-grid="' + key + '"]').appendChild(card(m));
        });
        Object.keys(counts).forEach(function (k) {
          var empty = document.querySelector('[data-empty="' + k + '"]');
          if (empty) empty.textContent = counts[k] === 0
            ? 'No ' + k + ' markets right now.'
            : '';
        });
      }).catch(function (err) {
        document.querySelectorAll('[data-empty]').forEach(function (p) {
          p.textContent = 'Could not load market data (' + err.message + '). Try the raw JSON link below.';
        });
      });
      window.fdTabs(document.getElementById('tabs'));
      window.fdInstallMotionToggle();
    })();
  