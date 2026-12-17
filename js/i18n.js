/**
 * LeadPredictor – translations (English / Bulgarian / German / Spanish) and language flags.
 * Exposed as window.LeadI18n.
 */
(function (root) {
  'use strict';

  /** Tiny dots for the 50 stars of the US flag (9 rows of 6 / 5). */
  function usStars() {
    let d = '';
    for (let row = 0; row < 9; row += 1) {
      const count = row % 2 === 0 ? 6 : 5;
      for (let col = 0; col < count; col += 1) {
        const x = 0.633 * (row % 2 === 0 ? 2 * col + 1 : 2 * col + 2);
        const y = 0.538 * (row + 1);
        d += `M${(x - 0.16).toFixed(3)} ${(y - 0.16).toFixed(3)}h.32v.32h-.32z`;
      }
    }
    return d;
  }

  const FLAG_US =
    '<svg viewBox="0 0 19 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<rect width="19" height="10" fill="#b22234"/>' +
    '<path d="M0 1.154h19M0 2.692h19M0 4.231h19M0 5.769h19M0 7.308h19M0 8.846h19" stroke="#fff" stroke-width=".769"/>' +
    '<rect width="7.6" height="5.385" fill="#3c3b6e"/>' +
    `<path d="${usStars()}" fill="#fff"/>` +
    '</svg>';

  const FLAG_BG =
    '<svg viewBox="0 0 5 3" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<rect width="5" height="1" fill="#fff"/>' +
    '<rect y="1" width="5" height="1" fill="#00966e"/>' +
    '<rect y="2" width="5" height="1" fill="#d62612"/>' +
    '</svg>';

  const FLAG_DE =
    '<svg viewBox="0 0 5 3" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<rect width="5" height="1" fill="#000"/>' +
    '<rect y="1" width="5" height="1" fill="#dd0000"/>' +
    '<rect y="2" width="5" height="1" fill="#ffce00"/>' +
    '</svg>';

  // Spain: red / yellow / red in 1:2:1 bands (simplified, without the coat of arms).
  const FLAG_ES =
    '<svg viewBox="0 0 4 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<rect width="4" height="4" fill="#aa151b"/>' +
    '<rect y="1" width="4" height="2" fill="#f1bf00"/>' +
    '</svg>';

  root.LeadI18n = {
    en: {
      code: 'en',
      locale: 'en-US',
      flag: FLAG_US,
      ui: {
        language: 'Language',
        currency: 'Currency',
        campaignStart: 'Campaign Start',
        campaignEnd: 'Campaign End',
        totalRevenue: 'Total Revenue',
        avgOrderValue: 'Avg. Order Value',
        prospects: 'Prospects',
        leads: 'Leads',
        customers: 'Customers',
        leadResponseRate: 'Lead Response Rate',
        prospectResponseRate: 'Prospect Response Rate',
        months: 'Months',
        month: 'Month',
        settings: 'Campaign settings',
        results: 'Forecast',
        rates: 'Response rates',
        chartLabel: 'Monthly forecast of prospects, leads and customers',
        chartEmpty: 'Correct the highlighted fields to see the monthly forecast.',
        datePlaceholder: 'dd-mmm-yyyy',
        chooseDate: 'Choose date',
        prevMonth: 'Previous month',
        nextMonth: 'Next month',
        prevYear: 'Previous year',
        nextYear: 'Next year',
        today: 'Today',
      },
      currencies: {
        USD: 'US Dollar',
        EUR: 'Euro',
        GBP: 'British Pound',
      },
      monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      monthTitle: (n) => `Month #${n}`,
      people: (count, formatted) => `${formatted} ${count === 1 ? 'person' : 'people'}`,
      errors: {
        required: 'This field is required.',
        notNumber: 'Enter a valid number.',
        nonNegative: 'Enter a number of 0 or more.',
        positive: 'Enter a number greater than 0.',
        tooLarge: 'The number is too large (max 1 000 000 000 000).',
        invalidDate: 'Enter a valid date.',
        endBeforeStart: 'The end date cannot be before the start date.',
        tooLong: 'The campaign can last at most 120 months.',
      },
    },

    bg: {
      code: 'bg',
      locale: 'bg-BG',
      flag: FLAG_BG,
      ui: {
        language: 'Език',
        currency: 'Валута',
        campaignStart: 'Начало на кампанията',
        campaignEnd: 'Край на кампанията',
        totalRevenue: 'Общ оборот',
        avgOrderValue: 'Средна стойност на поръчка',
        prospects: 'Контакти',
        leads: 'Потенциални клиенти',
        customers: 'Клиенти',
        leadResponseRate: 'Процент на отговорите от потенциални клиенти',
        prospectResponseRate: 'Процент на отговорите от контакти',
        months: 'Месеци',
        month: 'Месец',
        settings: 'Настройки на кампанията',
        results: 'Прогноза',
        rates: 'Проценти на отговорите',
        chartLabel: 'Месечна прогноза за контакти, потенциални клиенти и клиенти',
        chartEmpty: 'Поправете маркираните полета, за да видите месечната прогноза.',
        datePlaceholder: 'дд-ммм-гггг',
        chooseDate: 'Изберете дата',
        prevMonth: 'Предишен месец',
        nextMonth: 'Следващ месец',
        prevYear: 'Предишна година',
        nextYear: 'Следваща година',
        today: 'Днес',
      },
      currencies: {
        USD: 'Щатски долар',
        EUR: 'Евро',
        GBP: 'Британска лира',
      },
      monthsShort: ['яну', 'фев', 'мар', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек'],
      monthTitle: (n) => `Месец #${n}`,
      people: (count, formatted) => `${formatted} ${count === 1 ? 'човек' : 'души'}`,
      errors: {
        required: 'Полето е задължително.',
        notNumber: 'Въведете валидно число.',
        nonNegative: 'Въведете число, по-голямо или равно на 0.',
        positive: 'Въведете число, по-голямо от 0.',
        tooLarge: 'Числото е твърде голямо (макс. 1 000 000 000 000).',
        invalidDate: 'Въведете валидна дата.',
        endBeforeStart: 'Крайната дата не може да е преди началната.',
        tooLong: 'Кампанията може да продължи най-много 120 месеца.',
      },
    },

    de: {
      code: 'de',
      locale: 'de-DE',
      flag: FLAG_DE,
      ui: {
        language: 'Sprache',
        currency: 'Währung',
        campaignStart: 'Kampagnenstart',
        campaignEnd: 'Kampagnenende',
        totalRevenue: 'Gesamtumsatz',
        avgOrderValue: 'Durchschn. Bestellwert',
        prospects: 'Kontakte',
        leads: 'Leads',
        customers: 'Kunden',
        leadResponseRate: 'Antwortrate der Leads',
        prospectResponseRate: 'Antwortrate der Kontakte',
        months: 'Monate',
        month: 'Monat',
        settings: 'Kampagneneinstellungen',
        results: 'Prognose',
        rates: 'Antwortraten',
        chartLabel: 'Monatliche Prognose für Kontakte, Leads und Kunden',
        chartEmpty: 'Korrigieren Sie die markierten Felder, um die monatliche Prognose zu sehen.',
        datePlaceholder: 'tt-mmm-jjjj',
        chooseDate: 'Datum auswählen',
        prevMonth: 'Vorheriger Monat',
        nextMonth: 'Nächster Monat',
        prevYear: 'Vorheriges Jahr',
        nextYear: 'Nächstes Jahr',
        today: 'Heute',
      },
      currencies: {
        USD: 'US-Dollar',
        EUR: 'Euro',
        GBP: 'Britisches Pfund',
      },
      monthsShort: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
      monthTitle: (n) => `Monat #${n}`,
      people: (count, formatted) => `${formatted} ${count === 1 ? 'Person' : 'Personen'}`,
      errors: {
        required: 'Dieses Feld ist erforderlich.',
        notNumber: 'Geben Sie eine gültige Zahl ein.',
        nonNegative: 'Geben Sie eine Zahl größer oder gleich 0 ein.',
        positive: 'Geben Sie eine Zahl größer als 0 ein.',
        tooLarge: 'Die Zahl ist zu groß (max. 1 000 000 000 000).',
        invalidDate: 'Geben Sie ein gültiges Datum ein.',
        endBeforeStart: 'Das Enddatum darf nicht vor dem Startdatum liegen.',
        tooLong: 'Die Kampagne darf höchstens 120 Monate dauern.',
      },
    },

    es: {
      code: 'es',
      locale: 'es-ES',
      flag: FLAG_ES,
      ui: {
        language: 'Idioma',
        currency: 'Moneda',
        campaignStart: 'Inicio de la campaña',
        campaignEnd: 'Fin de la campaña',
        totalRevenue: 'Ingresos totales',
        avgOrderValue: 'Valor medio del pedido',
        prospects: 'Contactos',
        leads: 'Leads',
        customers: 'Clientes',
        leadResponseRate: 'Tasa de respuesta de leads',
        prospectResponseRate: 'Tasa de respuesta de contactos',
        months: 'Meses',
        month: 'Mes',
        settings: 'Configuración de la campaña',
        results: 'Previsión',
        rates: 'Tasas de respuesta',
        chartLabel: 'Previsión mensual de contactos, leads y clientes',
        chartEmpty: 'Corrija los campos marcados para ver la previsión mensual.',
        datePlaceholder: 'dd-mmm-aaaa',
        chooseDate: 'Elegir fecha',
        prevMonth: 'Mes anterior',
        nextMonth: 'Mes siguiente',
        prevYear: 'Año anterior',
        nextYear: 'Año siguiente',
        today: 'Hoy',
      },
      currencies: {
        USD: 'Dólar estadounidense',
        EUR: 'Euro',
        GBP: 'Libra esterlina',
      },
      monthsShort: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
      monthTitle: (n) => `Mes n.º ${n}`,
      people: (count, formatted) => `${formatted} ${count === 1 ? 'persona' : 'personas'}`,
      errors: {
        required: 'Este campo es obligatorio.',
        notNumber: 'Introduzca un número válido.',
        nonNegative: 'Introduzca un número mayor o igual que 0.',
        positive: 'Introduzca un número mayor que 0.',
        tooLarge: 'El número es demasiado grande (máx. 1 000 000 000 000).',
        invalidDate: 'Introduzca una fecha válida.',
        endBeforeStart: 'La fecha de fin no puede ser anterior a la de inicio.',
        tooLong: 'La campaña puede durar como máximo 120 meses.',
      },
    },
  };
})(window);
