// Public destination guide. No personal trip data belongs in this file.
// Checked by web search in December 2026; entries marked "לאמת" were not confirmed.

const host = `Oi, tudo bem? Meu nome é {name}. Viajo sozinho e estou procurando um quarto privativo ou estúdio em {place}, de {from} a {to}. Ainda está disponível? Qual é o valor total, com todas as taxas? O Wi-Fi é bom para trabalhar? Posso pagar com cartão? Obrigado!`;
const hostHe = 'שלום, אני {name}, מטייל לבד ומחפש חדר פרטי או סטודיו. שואל אם פנוי, מה המחיר הסופי כולל עמלות, אם ה-Wi-Fi מתאים לעבודה ואם אפשר לשלם בכרטיס.';
const coach = `Oi! Vou estar em {place} de {from} a {to} e queria treinar futevôlei, de preferência uma vez por dia. Vocês têm turma para o meu nível? Dá para fazer aula avulsa? Quais são os horários e o valor? Obrigado!`;
const coachHe = 'מספר באילו תאריכים אתה שם, ומבקש להתאמן בפוצ\'יוולי פעם ביום. שואל על קבוצה לרמה שלך, אימון בודד, שעות ומחיר.';

export const DESTS = {
  rio: {
    name: 'ריו', pt: 'Leblon / Ipanema',
    areas: [
      ['Leblon', 'הבחירה הראשונה שלך: שקטה, יוקרתית ומוקפדת יחסית. גם היקרה ביותר.'],
      ['Ipanema, סביב Posto 9–10', 'קרוב לרשתות ולבתי הקפה, והליכה קצרה ללבלון.'],
      ['Copacabana, סביב Posto 6', 'חלופה זולה יותר בצד שקרוב לאיפנמה. לאמת את הרחוב המדויק לפני הזמנה.'],
    ],
    avoid: 'מודעות זולות "ליד לבלון" נמצאות לפעמים בפאבלה Vidigal. לבדוק את המיקום במפה לפני שמזמינים.',
    safety: [
      'לא ללכת על החול אחרי החושך, גם לא באיפנמה ובלבלון.',
      'לרשת מביאים מעט: מגבת, מים, קצת מזומן. לא משאירים טלפון על החול כשנכנסים למים.',
      'בלילה נוסעים ב-Uber, לא באוטובוס. מחכים לו בתוך המקום ולא על המדרכה.',
    ],
    play: ['Footvolley Club, Posto 9', 'Alma Esportes, ליד Posto 10', 'Clínica de Futevôlei by Dunga, Ipanema', 'HD Futevôlei, Ipanema'],
    playNote: 'כולם דורשים תיאום מראש. לאמת מחיר ושעות ישירות מולם.',
    pay: 'כרטיס מתקבל כמעט בכל מקום. לדוכנים ולכיסא בחוף כדאי להחזיק קצת מזומן. כשמשלמים בכרטיס, לבדוק את הסכום על המסוף לפני שמצמידים.',
    travel: 'משדה התעופה הבינלאומי (GIG) ללבלון: Uber מהנקודה הרשמית באולם. לא להסכים להצעות של נהגים בטרמינל.',
    messages: { host: ['לינה', host, hostHe], coach: ['אימון', coach, coachHe] }, place: 'Leblon ou Ipanema',
  },
  goiania: {
    name: 'גויאניה', pt: 'Goiânia',
    areas: [
      ['Setor Bueno', 'מרכזי, שוקק, ליד Parque Vaca Brava. נחשב מהבטוחים בעיר.'],
      ['Setor Marista', 'מסעדות וחיי לילה, יקר יותר.'],
      ['Setor Oeste', 'ותיק ושקט יותר, עם שירותים קרובים.'],
    ],
    avoid: 'לפני שסוגרים מקום, לשאול את החברים על הרחוב עצמו. הם יודעים טוב יותר מכל מדריך.',
    safety: [
      'עיר גדולה בלי חוף: בערב נוסעים ב-Uber בין השכונות.',
      'לא להסתובב עם טלפון ביד ליד הכביש.',
      'פברואר חם וגשום. לשאול מראש אם המגרש מקורה.',
    ],
    play: ['Arena Coligados, Setor Sul', 'Barra Beach Tennis, Setor Jaó', 'Clube Jaó'],
    playNote: 'המידע ברשת על המקומות האלה ישן. לאמת עם החברים מי פעיל.',
    pay: 'כרטיס מספיק ברוב המקומות. במגרשים מבקשים הרבה פעמים Pix, אז אפשר שחבר ישלם ותחזיר לו.',
    travel: 'טסים ל-GYN. השדה בתוך העיר, ומשם Uber.',
    messages: {
      host: ['חברים', 'E aí, tudo certo? Chego em Goiânia no dia {from} e fico até {to}. Bora jogar um futevôlei nesses dias? Se souberem de um quarto ou apê bom perto de vocês, me avisem. Valeu!', 'מספר מתי אתה מגיע ועד מתי, מציע לשחק ביחד, ומבקש טיפ לחדר או דירה קרוב אליהם.'],
      coach: ['אימון', coach, coachHe],
    }, place: 'Goiânia',
  },
  maceio: {
    name: 'מסאיו', pt: 'Maceió',
    areas: [
      ['Ponta Verde', 'הכי מבוקשת, יפה ורגועה, הכול בהליכה.'],
      ['Pajuçara', 'על הטיילת, קרוב לרשתות. טובה לפעם ראשונה.'],
      ['Jatiúca', 'יותר ברים ויציאות בערב.'],
    ],
    avoid: 'לא להזמין ב-Pinheiro, Mutange, Bebedouro או Bom Parto: שכונות שפונו בגלל שקיעת קרקע. גם Jacintinho מופיעה ברשימות של אזורים שכדאי להימנע מהם.',
    safety: [
      'להישאר באזור הטיילת, שם יש יותר תאורה ונוכחות.',
      'בלילה לא יורדים לחול.',
      'ליציאה לבריכות הטבעיות, לבחור מפעיל רשמי ולבדוק שעות שפל.',
    ],
    play: ['CT Tatá Futevôlei, Pajuçara'],
    playNote: 'נמצא מקום אחד בלבד בחיפוש. לאמת שעות, ולשאול ברשתות על החוף בשעות אחר הצהריים.',
    pay: 'כרטיס במסעדות ובסופר. לחוף ולסירות להביא מזומן, לא תמיד יש מסוף.',
    travel: 'טסים ל-MCZ. השדה מחוץ לעיר, ומשם Uber לטיילת.',
    messages: { host: ['לינה', host, hostHe], coach: ['אימון', coach, coachHe] }, place: 'Ponta Verde ou Pajuçara',
  },
  morro: {
    name: 'מורו', pt: 'Morro de São Paulo',
    areas: [
      ['Segunda Praia', 'מרכז החוף והמסיבות. כיף, ורועש בלילה.'],
      ['Terceira Praia', 'פשרה טובה: קרוב לאקשן ועדיין אפשר לישון.'],
      ['Quarta Praia', 'שקט ורחב. הליכה ארוכה יותר לכפר.'],
    ],
    avoid: 'לשאול את המארח על Wi-Fi ועל רעש לפני שמזמינים, במיוחד אם צריך לעבוד.',
    safety: [
      'אין רכבים בכפר. מגיעים ברגל עם התיק, אז לארוז קל.',
      'לבדוק גאות לפני הליכה ארוכה בין החופים.',
      'לשמור כסף מזומן במקום סגור ולא לסמוך על כספומט אחד.',
    ],
    play: [],
    playNote: 'לא נמצא בית ספר לפוצ\'יוולי בחיפוש. לשאול ברשתות ב-Segunda Praia או את המארח.',
    pay: 'להביא מזומן מהיבשה. אגרת כניסה לאי (TUPA): בין R$70 ל-R$90 לפי הדיווחים, משלמים ברציף או באתר העירייה. לאמת את הסכום.',
    travel: 'קטמרן מ-Terminal Náutico בסלבדור: כשעתיים ו-20 דקות, בערך R$152 (מחיר סוף 2025). ההפלגות בשעות היום בלבד, אז טיסה שנוחתת אחר הצהריים דורשת לילה בסלבדור. ים גבוה עלול לבטל הפלגות, אז להשאיר מרווח לפני הטיסה לריו.',
    messages: { host: ['לינה', host, hostHe], coach: ['אימון', 'Oi! Vou estar em Morro de São Paulo de {from} a {to}. Tem alguém que dá aula de futevôlei ou um grupo que joga na praia? Quais são os horários? Obrigado!', 'שואל אם יש מי שמלמד פוצ\'יוולי או קבוצה שמשחקת על החוף, ובאילו שעות.'] }, place: 'Morro de São Paulo',
  },
};

export const PIX = 'Pix הוא תשלום מיידי מהטלפון, וכמעט כולם משתמשים בו. בדרך כלל דרושים מספר CPF וחשבון ברזילאי. זר יכול להוציא CPF, אבל הדרישות משתנות, אז לבדוק מול הקונסוליה. עד אז: שני כרטיסים שונים ומזומן.';
export const EMERGENCY = [['190', 'משטרה'], ['192', 'אמבולנס'], ['193', 'כיבוי והצלה']];
export const nameOf = id => DESTS[id]?.name || id;
