import type { Book } from "../e2e/support/content.ts";

export interface StoreLocale {
  id: string;
  // the browser's locale
  locale: string;
  // the extension UI language
  uiLanguage: string;
  // the language of the sample pages, and the one they are translated into
  source: string;
  target: string;
  captions: Record<"hover" | "writing" | "pdf" | "ebook" | "engines", readonly [string, string]>;
  article: { site: string; kicker: string; title: string; byline: string; paragraphs: string[] };
  chat: { name: string; messages: string[]; typed: string; typedIn: string; writeIn: string };
  paper: { title: string; authors: string; heading: string; paragraphs: string[] };
  book: Book;
  // the sentence each shot points at, and its translation
  hovered: Record<"article" | "paper" | "book", readonly [string, string]>;
}

const english = {
  article: {
    site: "The Weekly Journal",
    kicker: "Travel",
    title: "The Quiet Return of the Night Train",
    byline: "By Clara Jensen · 6 min read",
    paragraphs: [
      "Across Europe, overnight trains are making a quiet comeback. Travelers who once chose short flights are rediscovering the pleasure of falling asleep in one city and waking up in another.",
      "Rail operators say demand has grown faster than they can add new carriages. On popular routes, sleeper cabins now sell out weeks in advance, especially during the summer.",
      "For many passengers, the appeal is simple: a bed, a window, and no airport security lines.",
    ],
  },
  paper: {
    title: "Sleep and Memory in Long-Distance Travelers",
    authors: "M. Alvarez, J. Lindqvist, T. Okafor",
    heading: "1. Introduction",
    paragraphs: [
      "Sleep plays a central role in how we form new memories. During deep sleep, the brain replays recent experiences and stores the important ones for the long term. Travelers who cross several time zones often lose this stage of sleep for days.",
      "Most earlier studies looked at pilots and flight crews. Little is known about people who travel slowly, by train or by ship. We followed 120 passengers on overnight routes and tested what they remembered the next morning.",
      "Our results suggest that a familiar routine matters more than the bed itself. Passengers who kept their usual bedtime remembered nearly as much as they did at home.",
    ],
  },
  book: {
    lang: "en",
    title: "A Short Guide to Slow Travel",
    chapter: "Chapter 1: Arriving Slowly",
    paragraphs: [
      "The first morning in a new town is always the quietest. You do not know where the bakery is yet, or which street leads down to the river.",
      "By the third day, the dogs stop barking at you and the woman at the post office knows your name.",
      "Slow travel is less about distance and more about attention. Instead of collecting destinations, you spend longer in fewer places and let each one reveal itself.",
      "I learned this by accident. A missed connection left me for three days in a village whose name I could not pronounce, and by the second evening the baker was saving me a loaf.",
      "Nothing much happened there. People swept their steps, argued about football and watched the hills change color. I wrote more in those three days than in the month before.",
      "When the next train finally came, I let it leave without me. There would be another one on Thursday, and the plums were nearly ripe.",
      "Since then I have kept a simple rule: stay until you have a favorite chair. It may be in a café, on a pier or under somebody else's tree, but once you have it, you have arrived.",
    ],
  },
};

const spanish = {
  article: {
    site: "La Gaceta Semanal",
    kicker: "Viajes",
    title: "El regreso silencioso del tren nocturno",
    byline: "Por Clara Jensen · 6 min de lectura",
    paragraphs: [
      "Los trenes nocturnos vuelven poco a poco a toda Europa. Quienes antes elegían vuelos cortos redescubren el placer de dormirse en una ciudad y despertar en otra.",
      "Las compañías dicen que la demanda crece más rápido que el número de vagones. En las rutas más populares, las literas se agotan con semanas de antelación, sobre todo en verano.",
      "Para muchos pasajeros, el atractivo es sencillo: una cama, una ventana y ninguna cola en el aeropuerto.",
    ],
  },
  paper: {
    title: "Sueño y memoria en viajeros de larga distancia",
    authors: "M. Álvarez, J. Lindqvist, T. Okafor",
    heading: "1. Introducción",
    paragraphs: [
      "El sueño es esencial para formar nuevos recuerdos. Durante el sueño profundo, el cerebro repasa las experiencias recientes y guarda las más importantes. Los viajeros que cruzan varios husos horarios suelen perder esta fase durante días.",
      "La mayoría de los estudios anteriores se centró en pilotos y tripulaciones. Se sabe poco de quienes viajan despacio, en tren o en barco. Seguimos a 120 pasajeros de rutas nocturnas y evaluamos lo que recordaban a la mañana siguiente.",
      "Los resultados indican que la rutina importa más que la cama. Los pasajeros que mantuvieron su hora habitual recordaron casi tanto como en casa.",
    ],
  },
  book: {
    lang: "es",
    title: "Breve guía del viaje lento",
    chapter: "Capítulo 1: Llegar despacio",
    paragraphs: [
      "La primera mañana en un pueblo nuevo es siempre la más tranquila. Todavía no sabes dónde está la panadería ni qué calle baja hasta el río.",
      "Al tercer día, los perros dejan de ladrarte y la mujer de correos ya sabe cómo te llamas.",
      "Viajar despacio no es cuestión de distancia, sino de atención. En lugar de coleccionar destinos, pasas más tiempo en menos lugares y dejas que cada uno se muestre.",
      "Lo aprendí por accidente. Perdí un tren y me quedé tres días en un pueblo cuyo nombre no sabía pronunciar; la segunda tarde, el panadero ya me guardaba una hogaza.",
      "Allí no pasaba gran cosa. La gente barría la entrada, discutía de fútbol y miraba cómo cambiaban de color las colinas. Escribí más en esos tres días que en todo el mes anterior.",
      "Cuando por fin llegó el tren, lo dejé marchar. Habría otro el jueves, y las ciruelas estaban casi maduras.",
      "Desde entonces sigo una regla sencilla: quédate hasta que tengas una silla favorita. Puede estar en un café, en un muelle o bajo un árbol ajeno, pero cuando la tienes, has llegado.",
    ],
  },
};

export const storeLocales: StoreLocale[] = [
  {
    id: "en",
    locale: "en-US",
    uiLanguage: "en",
    source: "es",
    target: "en",
    captions: {
      hover: [
        "Point at text to translate it",
        "The translation appears right next to your cursor.",
      ],
      writing: ["Write in any language", "Press Right Alt to translate what you just typed."],
      pdf: ["Works in PDF files", "PDFs open in a built-in viewer with the same tooltips."],
      ebook: [
        "Read ebooks in other languages",
        "Open EPUB, MOBI, FB2 and CBZ files in the reader.",
      ],
      engines: [
        "Choose your translation engines",
        "If one fails, the next in your list takes over.",
      ],
    },
    ...spanish,
    chat: {
      name: "Lucía",
      messages: [
        "¡Hola! ¿Sigue en pie lo del viernes?",
        "He encontrado un sitio genial para cenar.",
      ],
      typed: "Yes! See you at the station at seven.",
      typedIn: "en",
      writeIn: "es",
    },
    hovered: {
      article: [
        "Los trenes nocturnos vuelven poco a poco a toda Europa.",
        "Night trains are slowly returning across Europe.",
      ],
      paper: [
        "La mayoría de los estudios anteriores se centró en pilotos y tripulaciones.",
        "Most earlier studies focused on pilots and flight crews.",
      ],
      book: [
        "Viajar despacio no es cuestión de distancia, sino de atención.",
        "Slow travel is not about distance but about attention.",
      ],
    },
  },
  {
    id: "ko",
    locale: "ko-KR",
    uiLanguage: "ko",
    source: "en",
    target: "ko",
    captions: {
      hover: ["마우스만 올리면 번역됩니다", "커서를 올린 바로 그 자리에 번역이 나타납니다."],
      writing: [
        "내가 쓴 글도 키 하나로 번역",
        "오른쪽 Alt를 누르면 입력한 글이 번역문으로 바뀝니다.",
      ],
      pdf: ["PDF에서도 똑같이", "내장 뷰어로 열어 같은 툴팁으로 읽을 수 있습니다."],
      ebook: ["전자책도 번역하며 읽기", "EPUB, MOBI, FB2, CBZ 파일을 내장 리더로 엽니다."],
      engines: ["번역 엔진은 원하는 대로", "하나가 실패하면 다음 엔진이 이어서 번역합니다."],
    },
    ...english,
    chat: {
      name: "Emma",
      messages: ["Hey! Are we still on for Friday?", "I found a great place for dinner."],
      typed: "그럼! 7시에 역에서 보자.",
      typedIn: "ko",
      writeIn: "en",
    },
    hovered: {
      article: [
        "Across Europe, overnight trains are making a quiet comeback.",
        "유럽 전역에서 야간열차가 조용히 돌아오고 있습니다.",
      ],
      paper: [
        "Most earlier studies looked at pilots and flight crews.",
        "이전 연구는 대부분 조종사와 승무원을 다뤘습니다.",
      ],
      book: [
        "Slow travel is less about distance and more about attention.",
        "느린 여행에서 중요한 것은 거리보다 관심입니다.",
      ],
    },
  },
];

export const chatTranslations: Readonly<Record<string, string>> = {
  "Yes! See you at the station at seven.": "¡Sí! Nos vemos en la estación a las siete.",
  "그럼! 7시에 역에서 보자.": "Sure! See you at the station at seven.",
};
