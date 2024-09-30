const translations = {
    en: {
        "Soccer": "Soccer",
        "Soccer - Fixtures": "Soccer - Fixtures",
        "Cricket": "Cricket",
        "Tennis": "Tennis",
        "Horse Racing": "Horse Racing",
        "Horse Racing - Today's Card": "Horse Racing - Today's Card",
        "Basketball": "Basketball",
        "Greyhound Racing": "Greyhound Racing",
        "Greyhound Racing - Today's Card": "Greyhound Racing - Today's Card",
    },
    da: {
        "Soccer": "Fodbold",
        "Soccer - Fixtures": "Fodbold - Kampprogram",
        "Cricket": "Cricket",
        "Tennis": "Tennis",
        "Horse Racing": "Hestevæddeløb",
        "Horse Racing - Today's Card": "Hestevæddeløb - Dagens kort",
        "Basketball": "Basketball",
        "Greyhound Racing": "Greyhound-væddeløb",
        "Greyhound Racing - Today's Card": "Greyhound-væddeløb - Dagens kort",
    },
    de: {
        "Soccer": "Fußball",
        "Soccer - Fixtures": "Fußball - Spielplan",
        "Cricket": "Cricket",
        "Tennis": "Tennis",
        "Horse Racing": "Pferderennen",
        "Horse Racing - Today's Card": "Pferderennen - Heutige Karte",
        "Basketball": "Basketball",
        "Greyhound Racing": "Windhundrennen",
        "Greyhound Racing - Today's Card": "Windhundrennen - Heutige Karte",
    },
    it: {
        "Soccer": "Calcio",
        "Soccer - Fixtures": "Calcio - Calendario",
        "Cricket": "Cricket",
        "Tennis": "Tennis",
        "Horse Racing": "Ippica",
        "Horse Racing - Today's Card": "Ippica - La carta di oggi",
        "Basketball": "Pallacanestro",
        "Greyhound Racing": "Corsa di levrieri",
        "Greyhound Racing - Today's Card": "Corsa di levrieri - La carta di oggi",
    },
    pt: {
        "Soccer": "Futebol",
        "Soccer - Fixtures": "Futebol - Jogos",
        "Cricket": "Críquete",
        "Tennis": "Tênis",
        "Horse Racing": "Corrida de Cavalos",
        "Horse Racing - Today's Card": "Corrida de Cavalos - Cartão de hoje",
        "Basketball": "Basquetebol",
        "Greyhound Racing": "Corrida de Galgos",
        "Greyhound Racing - Today's Card": "Corrida de Galgos - Cartão de hoje",
    },
    ru: {
        "Soccer": "Футбол",
        "Soccer - Fixtures": "Футбол - Расписание",
        "Cricket": "Крикет",
        "Tennis": "Теннис",
        "Horse Racing": "Скачки",
        "Horse Racing - Today's Card": "Скачки - Карта на сегодня",
        "Basketball": "Баскетбол",
        "Greyhound Racing": "Гонки на борзых",
        "Greyhound Racing - Today's Card": "Гонки на борзых - Карта на сегодня",
    },
    es: {
        "Soccer": "Fútbol",
        "Soccer - Fixtures": "Fútbol - Calendario",
        "Cricket": "Críquet",
        "Tennis": "Tenis",
        "Horse Racing": "Carreras de caballos",
        "Horse Racing - Today's Card": "Carreras de caballos - Tarjeta de hoy",
        "Basketball": "Baloncesto",
        "Greyhound Racing": "Carreras de galgos",
        "Greyhound Racing - Today's Card": "Carreras de galgos - Tarjeta de hoy",
    },
    sv: {
        "Soccer": "Fotboll",
        "Soccer - Fixtures": "Fotboll - Matchschema",
        "Cricket": "Cricket",
        "Tennis": "Tennis",
        "Horse Racing": "Hästracing",
        "Horse Racing - Today's Card": "Hästracing - Dagens kort",
        "Basketball": "Basketboll",
        "Greyhound Racing": "Vinthundracing",
        "Greyhound Racing - Today's Card": "Vinthundracing - Dagens kort",
    },
};




// Translation function
export function translateCustomOrder(customOrder: string[], locale: string): string[] {
    return customOrder.map(item => translations[locale]?.[item] || item);
}


export function translateEventType(eventType: string, locale: string): string {
    return translations[locale]?.[eventType] || eventType;
}



const fixturesTranslations = {
    en: "Fixtures",
    da: "Kampprogram",
    de: "Spielplan",
    it: "Calendario",
    pt: "Jogos",
    ru: "Расписание",
    es: "Calendario",
    sv: "Matchschema",
};

export function translateFixtures(locale: string): string {
    return fixturesTranslations[locale] || fixturesTranslations['en'];
}
