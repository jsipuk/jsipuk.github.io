/* real.js — places where all of this happened for real.
   k: which colour the ground takes. ipa: how it was said, or our best guess. codes: whose voice should read it, best first;
   text: how to spell it for the first of those. star: worked out by scholars, never written down. */
(function (G) {
'use strict';
const EN = ['en'], LATIN = ['it', 'es', 'ro', 'el', 'en'], OLD = ['nl', 'de', 'hr', 'cs', 'en'], NORSE = ['de', 'nl', 'fi', 'cs', 'en'], SPAIN = ['es', 'it', 'en'];
const W = 'https://en.wikipedia.org/wiki/';
G.Real = [
  {
    n: 'Pendle Hill', at: 'Lancashire', gist: 'Says hill three times', like: 'hills',
    bits: [['Pen', 'hill', 0], ['dle', 'hill', 2], ['Hill', 'hill', 2]],
    lede: 'It says ‘hill’ three times, in two languages.',
    rows: [
      { who: 'English', k: 2, when: 'Today', n: 'Pendle Hill', ipa: 'pendəl hil', codes: EN, text: 'Pendle Hill', why: 'Nobody remembers that Pendle says it twice already, so they add it once more. The d is a stowaway: it slipped in between n and l, as it did in spindle, which used to be spinel.' },
      { who: 'English', k: 2, when: '1258', n: 'Pennul', ipa: 'penul', codes: EN, text: 'Pennool', why: 'English speakers have taken the old name and stuck their own word, hyll, on the end.' },
      { who: 'Brittonic', k: 0, when: 'Before English', n: 'penn', star: 1, ipa: 'pen', codes: EN, text: 'pen', why: '‘Head’, or ‘hill’. Welsh still has it: pen.' },
    ],
    from: [['Wikipedia', W + 'Pendle_Hill'], ['SurnameDB', 'https://www.surnamedb.com/Surname/Pendle']],
  },
  {
    n: 'York', at: 'Yorkshire', gist: 'Misheard twice, then worn to a stub', like: 'worn',
    lede: 'Four syllables down to one, by way of a yew tree, a wild boar and a bay. In 1664 what was left got carried to New Amsterdam.',
    rows: [
      { who: 'English', k: 2, when: 'By the 1200s', n: 'York', ipa: 'jɔːk', codes: EN, text: 'York', why: 'Everyday use grinds it down to one beat.' },
      { who: 'Norse', k: 3, when: 'After 866', n: 'Jórvík', ipa: 'joːrwiːk', codes: NORSE, why: 'Norse speakers take the city, drop the f from the middle, and make the end sound like vík, their word for a bay. There’s no bay.' },
      { who: 'Old English', k: 2, when: 'Before the Vikings', n: 'Eoforwic', ipa: 'eovorwiːtʃ', codes: OLD, why: 'English speakers hear eofor in it: ‘wild boar’. The end becomes wic, their word for a town.' },
      { who: 'Latin', k: 1, when: 'Roman Britain', n: 'Eboracum', ipa: 'eboraːkum', pen: 1, codes: LATIN, why: 'The Romans write down what the locals call it.' },
      { who: 'Brittonic', k: 0, when: 'Before the Romans', n: 'Eburākon', star: 1, ipa: 'eburaːkon', pen: 1, codes: LATIN, why: 'Probably ‘the place of the yews’. It may be ‘the place of a man called Eburos’; scholars still argue.' },
    ],
    from: [['Society for Name Studies', 'https://www.snsbi.org.uk/exploring-names/place-names/york/'], ['English Place-Name Society', 'https://epns.nottingham.ac.uk/browse/id/53285444b47fc40a4d000001-York']],
  },
  {
    n: 'Key West', at: 'Florida', gist: 'Has a bone in it', like: 'heard',
    bits: [['Key', 'island', 1], ['West', 'bone', 1]],
    lede: 'It means ‘bone island’.',
    rows: [
      { who: 'English', k: 2, when: 'Today', n: 'Key West', ipa: 'kiː west', codes: EN, text: 'Key West', why: 'English speakers hear ‘west’ in hueso, and the name bends to fit. It sits near the western end of its chain, which must have helped. Nobody noted down when it happened.' },
      { who: 'Spanish', k: 1, when: 'Before that', n: 'Cayo Hueso', ipa: 'kajo weso', codes: SPAIN, text: 'Cayo Hueso', why: '‘Bone island’. The story goes that the first sailors found the beach scattered with them.' },
    ],
    from: [['Wikipedia', W + 'Key_West'], ['Florida Center for Instructional Technology', 'https://fcit.usf.edu/FLORIDA/docs/k/keys03.htm']],
  },
  {
    n: 'Bath', at: 'Somerset', gist: 'Threw out a goddess', like: 'renamed',
    lede: 'The Romans named it after a goddess. The next people along looked at the steaming water and said what they saw.',
    rows: [
      { who: 'English', k: 2, when: 'Today', n: 'Bath', ipa: 'baːθ', codes: EN, text: 'Bath', why: 'The ‘at the’ has gone, and so has every bath but one. The spelling’s settled; the a is still short in the north and long in much of the south.' },
      { who: 'Old English', k: 2, when: 'After 675', n: 'Baðum', ipa: 'baðum', codes: ['en', 'el', 'es'], text: 'bah-thum', why: '‘At the baths’. The hot has worn off.' },
      { who: 'Old English', k: 2, when: '675', n: 'Hat Bathu', ipa: 'haːt baðu', codes: ['en', 'el', 'es'], text: 'haht bah-thoo', why: '‘Hot baths’, in a charter. The old name’s dropped, and the goddess goes with it.' },
      { who: 'Latin', k: 1, when: 'Roman Britain', n: 'Aquae Sulis', ipa: 'akwaj suːlis', codes: LATIN, text: 'aquai sulis', why: '‘The waters of Sulis’, goddess of the hot spring. She was here before the Romans were.' },
    ],
    from: [['Wikipedia', W + 'Bath,_Somerset'], ['Building History', 'https://www.buildinghistory.org/bath/saxon/atthebaths.shtml']],
  },
  {
    n: 'River Avon', at: 'Britain, about nine times over', gist: 'The river called river', like: 'rivers',
    bits: [['River', 'river', 2], ['Avon', 'river', 0]],
    lede: 'It says ‘river’ twice. So do the other eight or so.',
    rows: [
      { who: 'English', k: 2, when: 'Today', n: 'River Avon', ipa: 'rivə ejvən', codes: EN, text: 'River Avon', why: 'English speakers took the word for a name, and put their own word in front.' },
      { who: 'Brittonic', k: 0, when: 'Before English', n: 'abonā', star: 1, ipa: 'abonaː', codes: LATIN, why: '‘River’. That’s all it was to them. Welsh still says afon.' },
    ],
    from: [['Wikipedia', W + 'River_Avon,_Bristol'], ['Country Life', 'https://www.countrylife.co.uk/nature/from-the-box-to-the-yox-how-did-our-rivers-get-their-names-265179']],
  },
  {
    n: 'Torpenhow Hill', at: 'Cumbria, supposedly', gist: 'The famous one, which isn’t there',
    bits: [['Tor', 'hill?', 0], ['pen', 'hill?', 0], ['how', 'hill?', 3], ['Hill', 'hill?', 2]],
    lede: 'You’ll read that this one says ‘hill’ four times. It’s the best-known name of its kind in the world. There’s a village called Torpenhow (locals say something like truh-PEN-uh), and no hill of that name.',
    rows: [
      { who: 'The debunking', k: 'y', when: '2003', why: 'Darryl Francis checks. No hill there goes by that name, on the map or in the village.' },
      { who: 'The story grows', k: 3, when: 'Later', why: 'Somebody puts a Hill on the end, to make four.' },
      { who: 'The story', k: 2, when: '1688', why: 'Thomas Denton writes that three peoples each added their own word for hill. The English Place-Name Society says he had it wrong.' },
    ],
    end: 'So stories pick up spare hills too.',
    from: [['Wikipedia', W + 'Torpenhow_Hill'], ['English Place-Name Society', 'https://epns.nottingham.ac.uk/browse/Cumberland/Torpenhow/532847f8b47fc408f900103f-Torpenhow']],
  },
];
})(typeof window !== 'undefined' ? window : globalThis);
