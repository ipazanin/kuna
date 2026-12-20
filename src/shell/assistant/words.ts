import { language } from '../../shared/text/language'
import type { Translation } from '../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

export const en = {
  purpose: 'Screens that belong to no one app, and the settings of this device that every app follows.',
  on: 'On',
  off: 'Off',
  thisDevice: 'This device',
  foldedCards: 'Folded cards',
  outside: {
    reloads: 'This card has no Undo. Kuna loads again in the new language, and the chat stays.',
    syncs:
      'Accept syncs every app whose file is on Drive and reads the mail of apps kept in this browser, through Google and the banks. A bank asked in the last six hours is left alone. What each step writes keeps its Undo on the sync list.',
    syncsBanksNow:
      'Accept syncs every app whose file is on Drive and reads the mail of apps kept in this browser, through Google and the banks, and asks every linked bank now. What each step writes keeps its Undo on the sync list.',
  },
  home: {
    drive: 'Google Drive',
    browser: 'This browser',
    askAgain: 'Ask again',
  },
  refused: {
    same: 'Nothing would change, as that is already set.',
    twice: 'A card changes each setting once.',
    noAnswer: 'Kuna has not asked yet which apps you use. The home asks on the first visit, so link the home and let the person answer there.',
    inUse: 'That app is already in use on this device.',
    notAnswered: 'Kuna already asks where new files go, as this device keeps no answer.',
    changedSince: 'Nothing was changed. That setting was changed since the card was made.',
    noneFolded: 'No card is folded on this device.',
    syncAlone: 'A sync goes on a card of its own. Propose it alone.',
    nothingToSync: 'No app keeps its file on Google Drive or reads its mail, so there is nothing to sync.',
    chatWidthRange: (least: number, most: number) => `The chat is between ${least} and ${most} px wide.`,
    oneOf: (choices: string) => `That is one of ${choices}.`,
    noSuchOperation: 'There is no such operation.',
  },
  reports: {
    netWorth: {
      title: 'net worth',
      about:
        'Today’s net worth over the apps that add up: the sum, what you have and what you owe, each part by its app, each loan by its lender and payout or start day, and what the sum leaves out.',
    },
  },
  settings: {
    theme: 'The look on this device: system, light or dark.',
    language: 'The language on this device: browser, en or hr. Changing it loads Kuna again.',
    autoSync: 'Whether this device syncs as Kuna opens and when it comes back after ten minutes.',
    apps: 'The apps the person said they use. An app left out waits under Other apps on the home until it has a file.',
    filesHome: 'Where new files go, Google Drive or this browser. The chat may only forget the answer, so Kuna asks again.',
    syncNow: 'Sync now, of every app whose file is on Drive, with the banks asked once six hours have passed or at once.',
    foldedCards: 'The cards the person folded on this device. The chat may only open them all.',
    sidebarLayout: 'How the sidebar shows: expanded, icons or hidden. It shows as chosen once the window has room for it beside the page, and opening the chat never changes it.',
    chatWidth: 'The chat panel’s width in px on this device, or its default.',
    neverProvider: 'The AI company, its key and its model, and fetching or deleting keys kept in the Google account.',
    neverAnonymise: 'Anonymise and Always allow, for each AI company. They guard what the chat sends.',
    neverHistory: 'Clearing the chat history.',
    neverGoogle: 'Signing out of Google, allowing Google access a sync misses, and deleting all of Kuna. Google’s consent window needs the person.',
    neverMail:
      "Stopping every app's mail at once, on Kuna settings, Mail. To stop one app's mail, switch it off through that app's own operation: Company's statements_mail setting set to FALSE, or Investments' IBKR mail reader with on no. Turning mail on again asks Google's consent, so link that app's Settings, General.",
  },
}

export const hr: Translation<typeof en> = {
  purpose: 'Zasloni koji ne pripadaju nijednoj aplikaciji i postavke ovog uređaja koje prate sve aplikacije.',
  on: 'Uključeno',
  off: 'Isključeno',
  thisDevice: 'Ovaj uređaj',
  foldedCards: 'Sklopljene kartice',
  outside: {
    reloads: 'Ova kartica nema poništavanje. Kuna se ponovno učitava na novom jeziku, a razgovor ostaje.',
    syncs:
      'Prihvati sinkronizira svaku aplikaciju čija je datoteka na Driveu i čita poštu aplikacija u ovom pregledniku, preko Googlea i banaka. Banka upitana u zadnjih šest sati ostaje na miru. Ono što svaki korak zapiše zadržava poništavanje na popisu sinkronizacije.',
    syncsBanksNow:
      'Prihvati sinkronizira svaku aplikaciju čija je datoteka na Driveu i čita poštu aplikacija u ovom pregledniku, preko Googlea i banaka, i odmah pita svaku povezanu banku. Ono što svaki korak zapiše zadržava poništavanje na popisu sinkronizacije.',
  },
  home: {
    drive: 'Google Drive',
    browser: 'Ovaj preglednik',
    askAgain: 'Pitaj ponovno',
  },
  refused: {
    same: 'Ništa se ne bi promijenilo jer je to već postavljeno.',
    twice: 'Kartica svaku postavku mijenja jednom.',
    noAnswer: 'Kuna još nije pitala koje aplikacije koristite. Početna stranica to pita pri prvom posjetu, pa povežite početnu stranicu i neka osoba odgovori ondje.',
    inUse: 'Ta se aplikacija na ovom uređaju već koristi.',
    notAnswered: 'Kuna već pita gdje idu nove datoteke jer ovaj uređaj ne čuva odgovor.',
    changedSince: 'Ništa nije promijenjeno. Ta je postavka promijenjena nakon što je kartica napravljena.',
    noneFolded: 'Na ovom uređaju nijedna kartica nije sklopljena.',
    syncAlone: 'Sinkronizacija ide na zasebnu karticu. Predložite je samu.',
    nothingToSync: 'Nijedna aplikacija ne drži datoteku na Google Driveu niti čita poštu, pa nema što sinkronizirati.',
    chatWidthRange: (least, most) => `Razgovor je širok od ${least} do ${most} px.`,
    oneOf: (choices) => `To je jedno od: ${choices}.`,
    noSuchOperation: 'Takva operacija ne postoji.',
  },
  reports: {
    netWorth: {
      title: 'neto imovina',
      about:
        'Današnja neto imovina preko aplikacija koje se zbrajaju: zbroj, što imate i što dugujete, svaki dio po aplikaciji, svaki kredit po zajmodavcu i danu isplate ili početka te ono što zbroj ne uključuje.',
    },
  },
  settings: {
    theme: 'Izgled na ovom uređaju: „system”, „light” ili „dark”.',
    language: 'Jezik na ovom uređaju: „browser”, „en” ili „hr”. Promjena ponovno učitava Kunu.',
    autoSync: 'Sinkronizira li se ovaj uređaj kad se Kuna otvori i kad joj se vratite nakon deset minuta.',
    apps: 'Aplikacije za koje je osoba rekla da ih koristi. Izostavljena aplikacija čeka pod Ostale aplikacije na početnoj stranici dok ne dobije datoteku.',
    filesHome: 'Gdje idu nove datoteke, Google Drive ili ovaj preglednik. Razgovor smije samo zaboraviti odgovor, pa Kuna ponovno pita.',
    syncNow: 'Sinkroniziraj sada, za svaku aplikaciju čija je datoteka na Driveu, s bankama upitanima nakon šest sati ili odmah.',
    foldedCards: 'Kartice koje je osoba sklopila na ovom uređaju. Razgovor ih smije samo sve otvoriti.',
    sidebarLayout: 'Kako se prikazuje bočna traka: proširena, ikone ili skrivena. Prikazuje se kako je odabrana kad joj prozor uz stranicu ima mjesta, a otvaranje razgovora nikad je ne mijenja.',
    chatWidth: 'Širina ploče razgovora u px na ovom uređaju ili zadana širina.',
    neverProvider: 'AI tvrtka, njezin ključ i model te dohvat ili brisanje ključeva spremljenih na Google računu.',
    neverAnonymise: 'Anonimiziraj i Uvijek dopusti, za svaku AI tvrtku. Oni čuvaju ono što razgovor šalje.',
    neverHistory: 'Brisanje povijesti razgovora.',
    neverGoogle: 'Odjava s Googlea, dopuštanje Google pristupa koji sinkronizaciji nedostaje i brisanje cijele Kune. Googleov prozor za privolu traži osobu.',
    neverMail:
      'Zaustavljanje pošte svih aplikacija odjednom, u Postavkama Kune, Pošta. Poštu jedne aplikacije isključite njezinom operacijom: postavku statements_mail u Tvrtki postavite na FALSE ili čitaču pošte IBKR-a u Ulaganjima stavite on na no. Ponovno uključivanje traži Googleovu privolu, pa dajte poveznicu prema postavkama te aplikacije.',
  },
}

export const words = language === 'hr' ? hr : en
