/* Envoi du formulaire de devis vers laphotodromoise@gmail.com via le script Google (dossier google-apps-script).
   L'e-mail reçu indique clairement qu'il vient du site La Photo Drômoise. */
(function () {
  var DEST = 'laphotodromoise@gmail.com';
  // Adresse du script Google (Apps Script) une fois installé — voir google-apps-script/LISEZ-MOI.md.
  // Si elle était vidée, les demandes repasseraient par FormSubmit (ancien service, déconseillé).
  var SCRIPT_GOOGLE = 'https://script.google.com/macros/s/AKfycbyYT-M8uxpb8BDm9AHk5D0yeD03fWa7ZEcXtd1H2sXP_fhwseRA0EYXE9QQ564-P1i4/exec';
  var forms = document.querySelectorAll('form.devis');
  if (!forms.length || !window.fetch) return;

  function frDate(d) {
    if (!d) return '';
    var p = d.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d;
  }

  var debut = Date.now();   // anti-spam : un humain met plusieurs secondes à remplir le formulaire
  function aujourdhui() {
    var d = new Date(), m = d.getMonth() + 1, j = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (j < 10 ? '0' : '') + j;
  }

  [].forEach.call(forms, function (f) {
    var btn = f.querySelector('button[type=submit]');

    // Particulier / Professionnel : les champs pro n'apparaissent (et ne sont envoyés) que pour un professionnel
    var blocPro = f.querySelector('.pro-champs');
    function majClient() {
      var estPro = !!f.querySelector('input[name="Client"][value="Professionnel"]:checked');
      if (!blocPro) return;
      blocPro.hidden = !estPro;
      [].forEach.call(blocPro.querySelectorAll('input'), function (i) { i.disabled = !estPro; });
      if (f.elements['Société']) f.elements['Société'].required = estPro;
      // Le code société ne concerne que les particuliers
      var blocPart = f.querySelector('.part-champs');
      if (blocPart) {
        blocPart.hidden = estPro;
        [].forEach.call(blocPart.querySelectorAll('input'), function (i) { i.disabled = estPro; });
      }
    }
    [].forEach.call(f.querySelectorAll('input[name="Client"]'), function (r) { r.addEventListener('change', majClient); });
    majClient();

    // Pas de date passée
    var champDate = f.elements['Date'];
    if (champDate) champDate.min = aujourdhui();
    if (champDate) champDate.addEventListener('input', function () {
      champDate.setCustomValidity(champDate.value && champDate.value < aujourdhui()
        ? "La date de l'événement ne peut pas être dans le passé." : '');
    });

    var err = document.createElement('p');
    err.className = 'devis-erreur'; err.hidden = true; err.setAttribute('role', 'alert');
    btn.insertAdjacentElement('afterend', err);
    var ok = document.createElement('div');
    ok.className = 'devis-ok'; ok.hidden = true; ok.setAttribute('role', 'status');
    ok.innerHTML = '<p class="devis-ok-titre">Merci, votre demande est bien envoyée ! 📸</p>' +
      '<p>Matthias vous répond avec un devis personnalisé sous 48 heures. ' +
      'Pensez à vérifier vos courriers indésirables.</p>';
    f.appendChild(ok);

    function fail(m) { err.textContent = m; err.hidden = false; }
    function val(name) { var el = f.elements[name]; return el && el.value ? String(el.value).trim() : ''; }
    function checked(name) {
      return [].slice.call(f.querySelectorAll('input[name="' + name + '"]:checked'))
        .map(function (i) { return i.value; }).join(', ');
    }

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (val('_honey')) return;
      if (champDate) champDate.dispatchEvent(new Event('input'));
      if (!f.checkValidity()) { f.reportValidity(); return; }
      err.hidden = true;

      var nom = val('Nom'), type = val("Type d'événement") || 'Événement';
      var page = document.title.split('–')[0].trim();
      var data = {
        'Site': 'La Photo Drômoise – laphotodromoise.com',
        'Envoyé depuis la page': page,
        'Client': checked('Client') || 'Particulier',
        'Nom & prénom': nom,
        'Société': val('Société'),
        'SIRET': val('SIRET'),
        'Téléphone': val('Téléphone'),
        'E-mail': val('email'),
        "Type d'événement": type,
        "Date de l'événement": frDate(val('Date')),
        'Lieu': val('Lieu'),
        "Nombre d'invités": val('Invités') || 'Non précisé',
        'Formule souhaitée': checked('Formule') || 'Non précisée',
        'Options': checked('Options') || 'Aucune',
        'Code société': checked('Client') === 'Professionnel' ? '' : (val('Code société') || '—'),
        'Nous a connus par': val('Source') || 'Non précisé',
        'Message': val('Message') || '—',
        '_subject': (checked('Client') === 'Professionnel' ? '💼 [Professionnel] ' : '📸 [Particulier] ') + 'Nouvelle demande de devis · '
          + (checked('Client') === 'Professionnel' && val('Société') ? val('Société') + ' · ' : '') + nom + ' · ' + type,
        '_replyto': val('email'),
        '_template': 'table',
        '_captcha': 'false'
      };

      btn.disabled = true; var label = btn.textContent; btn.textContent = 'Envoi en cours…';
      var envoi;
      if (SCRIPT_GOOGLE) {
        var p = new URLSearchParams();
        Object.keys(data).forEach(function (k) { if (k.charAt(0) !== '_') p.append(k, data[k]); });
        p.append('_duree', String(Math.round((Date.now() - debut) / 1000)));
        p.append('_honey', val('_honey'));
        envoi = fetch(SCRIPT_GOOGLE, { method: 'POST', body: p })
          .then(function (r) { return r.json().catch(function () { return { success: r.ok ? 'true' : 'false' }; })
            .then(function (j) { return { ok: r.ok, j: j }; }); });
      } else {
        envoi = fetch('https://formsubmit.co/ajax/' + DEST, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
      }
      envoi
        .then(function (x) {
          if (x.ok && String(x.j.success) === 'true') {
            [].forEach.call(f.children, function (c) { if (c !== ok) c.hidden = true; });
            ok.hidden = false; ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else if (/activat/i.test(String(x.j.message || ''))) {
            btn.disabled = false; btn.textContent = label;
            fail("Le formulaire n'est pas encore activé : un e-mail d'activation vient d'être envoyé à " + DEST +
              ". Cliquez sur « Activate Form » dans cet e-mail, puis renvoyez la demande.");
          } else { throw new Error(); }
        }).catch(function () {
          btn.disabled = false; btn.textContent = label;
          fail("L'envoi n'a pas abouti. Réessayez dans un instant, ou appelez-nous au 06 52 04 71 32.");
        });
    });
  });
})();
