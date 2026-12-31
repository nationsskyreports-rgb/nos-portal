/* games/bank.js — Ready-made general knowledge questions, and the text-file import.
   This file is public with the rest of the site: keep company information out of it. */
(function () {
  const G = window.NosGames;

  /* [question, correct answer, three wrong answers] */
  const BANK = [
    ['What is the capital of Japan?', 'Tokyo', 'Kyoto', 'Osaka', 'Seoul'],
    ['What is the capital of Australia?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
    ['What is the capital of Canada?', 'Ottawa', 'Toronto', 'Vancouver', 'Montreal'],
    ['What is the capital of Brazil?', 'Brasilia', 'Rio de Janeiro', 'Sao Paulo', 'Salvador'],
    ['What is the capital of Turkey?', 'Ankara', 'Istanbul', 'Izmir', 'Antalya'],
    ['What is the capital of Morocco?', 'Rabat', 'Casablanca', 'Marrakesh', 'Fez'],
    ['Which city is the federal city (capital) of Switzerland?', 'Bern', 'Zurich', 'Geneva', 'Basel'],
    ['What is the capital of Spain?', 'Madrid', 'Barcelona', 'Seville', 'Valencia'],
    ['What is the longest river in Africa?', 'The Nile', 'The Congo', 'The Niger', 'The Zambezi'],
    ['Which is the largest ocean?', 'Pacific', 'Atlantic', 'Indian', 'Arctic'],
    ['Which is the largest hot desert in the world?', 'Sahara', 'Arabian', 'Kalahari', 'Gobi'],
    ['Which is the highest mountain above sea level?', 'Everest', 'K2', 'Kilimanjaro', 'Mont Blanc'],
    ['Which is the smallest country in the world by area?', 'Vatican City', 'Monaco', 'San Marino', 'Malta'],
    ['Which is the largest country in the world by area?', 'Russia', 'Canada', 'China', 'United States'],
    ['On which continent is the Sinai Peninsula?', 'Asia', 'Africa', 'Europe', 'Oceania'],
    ['Which sea lies between Egypt and Saudi Arabia?', 'Red Sea', 'Dead Sea', 'Black Sea', 'Caspian Sea'],
    ['Which canal links the Mediterranean to the Red Sea?', 'Suez Canal', 'Panama Canal', 'Kiel Canal', 'Corinth Canal'],
    ['Which country is shaped like a boot?', 'Italy', 'Spain', 'Greece', 'Portugal'],
    ['What is the currency of Japan?', 'Yen', 'Yuan', 'Won', 'Ringgit'],
    ['What is the currency of the United Kingdom?', 'Pound sterling', 'Euro', 'Franc', 'Dollar'],
    ['In which country is the city of Petra?', 'Jordan', 'Lebanon', 'Syria', 'Iraq'],
    ['The Great Barrier Reef lies off which country?', 'Australia', 'South Africa', 'Mexico', 'Indonesia'],
    ['Which is the largest island in the world?', 'Greenland', 'New Guinea', 'Borneo', 'Madagascar'],
    ['Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Earth', 'Mars'],
    ['Which planet is called the Red Planet?', 'Mars', 'Venus', 'Jupiter', 'Mercury'],
    ['Which is the largest planet in our solar system?', 'Jupiter', 'Saturn', 'Neptune', 'Earth'],
    ['Which planet is famous for its bright rings?', 'Saturn', 'Mars', 'Venus', 'Mercury'],
    ['How many planets are in our solar system?', '8', '7', '9', '10'],
    ['Which star is closest to Earth?', 'The Sun', 'Proxima Centauri', 'Sirius', 'Polaris'],
    ['Which gas do plants absorb from the air?', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'],
    ['Which gas do humans need to breathe to live?', 'Oxygen', 'Carbon dioxide', 'Helium', 'Hydrogen'],
    ['Which gas makes up most of the air?', 'Nitrogen', 'Oxygen', 'Carbon dioxide', 'Argon'],
    ['What is the chemical symbol for gold?', 'Au', 'Ag', 'Gd', 'Go'],
    ['What is the chemical symbol for iron?', 'Fe', 'Ir', 'In', 'I'],
    ['What is the chemical formula of water?', 'H2O', 'CO2', 'O2', 'NaCl'],
    ['At what temperature does water boil at sea level?', '100 °C', '90 °C', '80 °C', '120 °C'],
    ['At what temperature does pure water freeze?', '0 °C', '10 °C', '-10 °C', '4 °C'],
    ['Which metal is liquid at room temperature?', 'Mercury', 'Iron', 'Copper', 'Zinc'],
    ['What is the hardest natural material?', 'Diamond', 'Iron', 'Granite', 'Quartz'],
    ['How many bones does an adult human usually have?', '206', '186', '226', '306'],
    ['Which is the largest organ of the human body?', 'Skin', 'Liver', 'Brain', 'Lungs'],
    ['How many chambers does the human heart have?', '4', '2', '3', '5'],
    ['Which blood cells carry oxygen?', 'Red blood cells', 'White blood cells', 'Platelets', 'Plasma cells'],
    ['Which vitamin does the skin make in sunlight?', 'Vitamin D', 'Vitamin A', 'Vitamin C', 'Vitamin K'],
    ['What is the largest animal on Earth?', 'Blue whale', 'African elephant', 'Giraffe', 'Whale shark'],
    ['What is the fastest land animal?', 'Cheetah', 'Lion', 'Horse', 'Gazelle'],
    ['What is the tallest animal?', 'Giraffe', 'Elephant', 'Camel', 'Ostrich'],
    ['How many legs does a spider have?', '8', '6', '10', '12'],
    ['Which mammal can truly fly?', 'Bat', 'Flying squirrel', 'Penguin', 'Ostrich'],
    ['What is the largest living bird?', 'Ostrich', 'Eagle', 'Emu', 'Albatross'],
    ['What is a baby kangaroo called?', 'Joey', 'Cub', 'Calf', 'Foal'],
    ['Which insects build honeycombs?', 'Bees', 'Ants', 'Butterflies', 'Beetles'],
    ['Which fruit is dried to make raisins?', 'Grape', 'Plum', 'Date', 'Fig'],
    ['What is the main ingredient of guacamole?', 'Avocado', 'Cucumber', 'Peas', 'Spinach'],
    ['How many sides does a hexagon have?', '6', '5', '7', '8'],
    ['How many degrees are in a right angle?', '90', '45', '180', '360'],
    ['What do the angles of a triangle add up to?', '180 degrees', '90 degrees', '270 degrees', '360 degrees'],
    ['What is 7 x 8?', '56', '54', '48', '64'],
    ['What is 15% of 200?', '30', '15', '25', '35'],
    ['Which number is L in Roman numerals?', '50', '5', '100', '500'],
    ['What is the smallest prime number?', '2', '1', '0', '3'],
    ['What is the square root of 144?', '12', '14', '11', '24'],
    ['How many seconds are in one hour?', '3600', '360', '6000', '1440'],
    ['How many days are in a leap year?', '366', '365', '364', '367'],
    ['Which month has the fewest days?', 'February', 'April', 'June', 'November'],
    ['How many players does a football team have on the pitch?', '11', '9', '10', '12'],
    ['How long is a football match without extra time?', '90 minutes', '60 minutes', '80 minutes', '100 minutes'],
    ['Which country won the 2022 FIFA World Cup?', 'Argentina', 'France', 'Brazil', 'Croatia'],
    ['How many rings are on the Olympic flag?', '5', '4', '6', '7'],
    ['How often are the Summer Olympics usually held?', 'Every 4 years', 'Every 2 years', 'Every 3 years', 'Every 5 years'],
    ['Wimbledon is a famous tournament in which sport?', 'Tennis', 'Golf', 'Cricket', 'Squash'],
    ['How many players per team are on a basketball court?', '5', '6', '7', '4'],
    ['Which sport is Mohamed Salah known for?', 'Football', 'Squash', 'Handball', 'Swimming'],
    ['Which chess piece moves only diagonally?', 'Bishop', 'Rook', 'Knight', 'King'],
    ['How many squares are on a chessboard?', '64', '49', '81', '100'],
    ['Who painted the Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Pablo Picasso'],
    ['Who wrote Romeo and Juliet?', 'William Shakespeare', 'Charles Dickens', 'Mark Twain', 'Jane Austen'],
    ['Which Egyptian writer won the Nobel Prize in Literature in 1988?', 'Naguib Mahfouz', 'Taha Hussein', 'Tawfiq al-Hakim', 'Youssef Idris'],
    ['How many colours are usually named in a rainbow?', '7', '5', '6', '8'],
    ['Which colour do you get by mixing blue and yellow paint?', 'Green', 'Purple', 'Orange', 'Brown'],
    ['Which instrument usually has 88 keys?', 'Piano', 'Organ', 'Accordion', 'Harp'],
    ['Who developed the theory of relativity?', 'Albert Einstein', 'Isaac Newton', 'Galileo Galilei', 'Niels Bohr'],
    ['Who is credited with inventing the telephone?', 'Alexander Graham Bell', 'Thomas Edison', 'Nikola Tesla', 'Guglielmo Marconi'],
    ['Who discovered penicillin?', 'Alexander Fleming', 'Louis Pasteur', 'Marie Curie', 'Edward Jenner'],
    ['Who was the first person to walk on the Moon?', 'Neil Armstrong', 'Buzz Aldrin', 'Yuri Gagarin', 'Michael Collins'],
    ['In which year did the Second World War end?', '1945', '1939', '1918', '1950'],
    ['Which ancient wonder is still standing?', 'Great Pyramid of Giza', 'Colossus of Rhodes', 'Lighthouse of Alexandria', 'Hanging Gardens of Babylon'],
    ['In which city is the Eiffel Tower?', 'Paris', 'Lyon', 'Brussels', 'London'],
    ['In which city is the Colosseum?', 'Rome', 'Athens', 'Venice', 'Milan'],
    ['In which country is the Taj Mahal?', 'India', 'Pakistan', 'Iran', 'Bangladesh'],
    ['Which country gave the Statue of Liberty to the United States?', 'France', 'United Kingdom', 'Spain', 'Italy'],
    ['In which city is Big Ben?', 'London', 'Dublin', 'Edinburgh', 'Manchester'],
    ['Which language has the most native speakers?', 'Mandarin Chinese', 'English', 'Spanish', 'Hindi'],
    ['What is the official language of Brazil?', 'Portuguese', 'Spanish', 'English', 'French'],
    ['What does CPU stand for?', 'Central Processing Unit', 'Computer Power Unit', 'Central Program Utility', 'Control Panel Unit'],
    ['What does PDF stand for?', 'Portable Document Format', 'Printed Data File', 'Public Document Form', 'Personal Data Folder'],
    ['What does HTTP stand for?', 'HyperText Transfer Protocol', 'High Transfer Text Program', 'Hyperlink Text Tool Process', 'Home Tool Transfer Protocol'],
    ['How many bits are in one byte?', '8', '4', '16', '32'],
    ['Which company makes the iPhone?', 'Apple', 'Samsung', 'Google', 'Nokia'],
    ['Which shortcut copies selected text on Windows?', 'Ctrl + C', 'Ctrl + V', 'Ctrl + X', 'Ctrl + Z']
  ];

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /* `count` bank questions that are not in `exclude`, answers in random order. */
  function random(count, exclude) {
    return shuffle(BANK.filter(([text]) => !exclude.includes(text))).slice(0, count).map(([text, ...answers]) => {
      const options = shuffle(answers.slice());
      return { text, options, correct: options.indexOf(answers[0]), bank: true };
    });
  }

  /* One block per question, blank line between blocks:
     the question, then 2 to 4 answers, the correct one starting with * */
  function parse(source) {
    const questions = [];
    let skipped = 0;
    source.replace(/^\uFEFF/, '').split(/\n[ \t\r]*\n/).forEach(block => {
      const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) return;
      const [text, ...answers] = lines;
      const marked = answers.filter(answer => answer.startsWith('*'));
      const options = answers.map(answer => answer.replace(/^\*\s*/, ''));
      if (answers.length < 2 || answers.length > 4 || marked.length !== 1 || options.some(o => !o)) skipped += 1;
      else questions.push({ text, options, correct: answers.indexOf(marked[0]) });
    });
    return { questions, skipped };
  }

  G.bank = { size: BANK.length, random, parse };
})();
