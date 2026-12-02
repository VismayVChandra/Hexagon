/**
 * The "Car of the day" stories: a short tale, three facts and a motivation pill for a car. Only cars listed here can come up as Car of the day,
 * so adding a story is all it takes to put a car in the rotation.
 *
 * Every claim here is a well-documented fact (a launch year, a record, a nickname, a design choice). Where a number is a company's own
 * claim, the text says so. When adding stories, keep to that: no rumours, no "some say" unless the text says that it is disputed.
 */
export interface CarStory {
  /** One short line for the Home card. */
  tag: string;
  /** The story, 70 to 110 words. */
  story: string;
  /** Three quick facts. */
  facts: [string, string, string];
  /**
   * The motivation pill, in two plain sentences: something true from this car's story, then what to do in the next hour.
   * No abstract sayings: the student should see at once how the car connects to studying.
   */
  pill: string;
}

export const CAR_STORIES: Record<string, CarStory> = {
  'maruti-alto': {
    tag: 'India’s everyday favourite',
    story:
      'The Alto name began in Japan in 1979 as a tiny, cheap Suzuki. Maruti brought its own Alto to India in 2000, and for years it was the car first-time buyers dreamed of: small enough for crowded streets, cheap to run and easy to fix at any local garage. Maruti says it was India’s best-selling car for sixteen years in a row. Plenty of people learned to drive in one.',
    facts: ['The first Suzuki Alto appeared in Japan in 1979', 'Launched in India in 2000', 'By Maruti’s own count, India’s best-seller for 16 years in a row'],
    pill: 'The Alto stayed India’s best-seller for years by being simple and dependable. Do one plain, focused block today and be dependable for it.',
  },
  'maruti-swift': {
    tag: 'The hatchback that made small cars fun',
    story:
      'When Maruti launched the Swift in India in 2005, it showed that a small hatchback could be fun, not just sensible. A short body, a light frame and an eager engine made it a favourite with young drivers, and later with the tuning crowd. Its sedan sibling, the Dzire, went on to sell in huge numbers too. Same idea, two personalities.',
    facts: ['Launched in India in 2005', 'Most versions weigh under a tonne, a big part of why it feels quick', 'The Dzire sedan grew from the same idea and became a best-seller itself'],
    pill: 'The Swift feels quick because it’s light, not big. Lighten your next hour: phone away, one subject, nothing else open.',
  },
  'tata-nano': {
    tag: 'The one-lakh-rupee dream',
    story:
      'In 2008, Ratan Tata unveiled the Nano with a promise: a proper car for around one lakh rupees, for families squeezing onto scooters. To hit that price, engineers rethought everything, from a tiny rear-mounted engine to a lightweight body with very simple parts. It never became the hit hoped for, partly because “the cheapest car” turned into a label buyers didn’t want. It is still one of the boldest engineering challenges in Indian car history.',
    facts: ['Unveiled at the Auto Expo in January 2008', 'A 624 cc two-cylinder engine, mounted at the back', 'Production wound down by 2019'],
    pill: 'The Nano team had a tiny budget, so they cut everything that wasn’t essential. Do that to your next hour: one chapter, nothing extra.',
  },
  'mahindra-thar': {
    tag: 'Born from a wartime jeep',
    story:
      'The Thar’s family tree goes back to the Willys Jeep of the Second World War. Mahindra began building Willys-type jeeps in India in the 1940s, and those tough, simple off-roaders carried farmers, soldiers and officials for decades. The first Thar arrived in 2010, and a completely new one in 2020, still on a ladder frame with proper four-wheel drive. Plenty of buyers choose it simply because it looks like it can go anywhere.',
    facts: ['Mahindra started building Willys-type jeeps in India in the 1940s', 'First Thar: 2010. All-new second generation: 2020', 'A ladder frame and four-wheel drive with a low range for hard going'],
    pill: 'The Thar’s roots go back to a simple wartime jeep that kept working for decades. Simple beats fancy: just read, practise, revise.',
  },
  'toyota-fortuner': {
    tag: 'The SUV with a pickup’s heart',
    story:
      'The Fortuner is built on the same bones as the Toyota Hilux pickup truck, which is why it feels so tough on bad roads. Toyota launched it in Thailand in 2005 and brought it to India in 2009, where it quickly became a status symbol for people who wanted a big, dependable SUV. Toyota’s reputation for cars that keep going for a very long time does a lot of the selling.',
    facts: ['Shares its platform with the Hilux pickup', 'Launched in 2005 in Thailand, and in India in 2009', 'Body-on-frame construction, like a truck'],
    pill: 'The Fortuner is built like a pickup truck, so it keeps going on bad roads. Keep going on the days you don’t feel like it: even 25 minutes counts.',
  },
  'hindustan-ambassador': {
    tag: 'The king of Indian roads',
    story:
      'The Ambassador is based on the British Morris Oxford, and Hindustan Motors built it in Uttarpara, West Bengal, from 1958 until 2014. In all those years its shape barely changed. For decades it was the car of ministers, officers and taxi drivers, which is why people called it the king of Indian roads. Its simple mechanics meant almost any mechanic in the country could fix it.',
    facts: ['Based on the British Morris Oxford III', 'Built in Uttarpara, West Bengal, from 1958 to 2014', 'Long the favourite of officials and taxi drivers'],
    pill: 'The Ambassador barely changed for decades and people trusted it for that. Study at the same time again tomorrow and you’ll build the same trust in yourself.',
  },
  'premier-padmini': {
    tag: 'Mumbai’s black-and-yellow legend',
    story:
      'The Padmini began as the Italian Fiat 1100 Delight, which Premier built under licence in India and later renamed Padmini. It soon filled Mumbai’s streets as the famous black-and-yellow taxi, and its rounded, cheerful body turned up in countless films. Mumbai’s age limit for taxis finally ended the Padmini’s run in 2023, but the car is still remembered as part of the city’s character.',
    facts: ['Started life as the Fiat 1100 Delight, built under licence', 'Was the standard Mumbai taxi for decades', 'The last Mumbai taxi Padminis left the road in 2023, under the 20-year age limit'],
    pill: 'The Padmini lasted because it was easy to keep running. Make your routine easy to keep running: same desk, same time, one subject.',
  },
  'toyota-innova': {
    tag: 'The family workhorse',
    story:
      'The Innova launched in India in 2005 and became the default choice for families, taxi operators and travel companies. It is a tall, roomy people-mover built on a ladder frame, which is why it handles heavy loads and rough roads so calmly. Drivers often talk about Innovas covering very high kilometres with little more than routine servicing.',
    facts: ['Launched in India in 2005', 'Seats seven or eight people', 'Built on a ladder frame, like a truck'],
    pill: 'Innovas are known for covering huge distances with only regular servicing. Your regular servicing is ten minutes of yesterday’s notes before you start.',
  },
  'volkswagen-golf': {
    tag: 'The car that replaced the Beetle',
    story:
      'By the early 1970s Volkswagen needed a successor to the Beetle. The answer was the Golf of 1974: front engine, front-wheel drive and a practical hatchback shape styled by Giorgetto Giugiaro. It set the template for the modern small family car, and the sporty GTI version of 1976 helped start the “hot hatch” idea. Over eight generations, more than 35 million have been sold.',
    facts: ['Launched in 1974, styled by Giorgetto Giugiaro', 'The Golf GTI (1976) helped start the hot-hatch idea', 'More than 35 million sold over eight generations'],
    pill: 'The Golf replaced the Beetle with a better idea, not a louder one. Study smarter: quiz yourself on a topic instead of just re-reading it.',
  },
  'mini-cooper': {
    tag: 'Small outside, huge inside',
    story:
      'Sir Alec Issigonis designed the original Mini in 1959 so that most of its floor space, about 80 percent, went to passengers and luggage. His trick was to mount the engine sideways and drive the front wheels, a layout almost every small car uses today. Tuned by John Cooper, it turned into a rally giant and won the Monte Carlo Rally in 1964, 1965 and 1967.',
    facts: ['Designed by Sir Alec Issigonis, launched in 1959', 'A sideways engine with front-wheel drive, the layout most small cars copied', 'Won the Monte Carlo Rally in 1964, 1965 and 1967'],
    pill: 'The Mini gave most of its floor to people by turning the engine sideways. Rearrange your time the same way: hardest topic first, while you’re fresh.',
  },
  'fiat-500': {
    tag: 'Italy’s tiny icon',
    story:
      'The 1957 Fiat Nuova 500, designed by Dante Giacosa, was made to get post-war Italy moving. It was tiny: a rear-mounted two-cylinder engine, room for four if everyone was friendly, and fuel use that barely troubled a wallet. It stayed in production until 1975, and millions were built. Fiat revived the name in 2007, and the little round shape still turns heads.',
    facts: ['Designed by Dante Giacosa, launched in 1957', 'A tiny two-cylinder engine at the back', 'Built from 1957 to 1975, in the millions'],
    pill: 'The Fiat 500 got a whole country moving with a tiny engine. You don’t need a long session: one 25-minute block moves you forward.',
  },
  'citroen-2cv': {
    tag: 'An umbrella on four wheels',
    story:
      'France’s 2CV was designed after the war with a famously odd brief: carry two farmers, in clogs, and a basket of eggs across a ploughed field without breaking a single egg. The result had long, soft suspension, a tiny air-cooled engine and a body so simple that its makers talked about “four wheels under an umbrella”. It was built from 1948 to 1990.',
    facts: ['The brief: two farmers in clogs and a basket of eggs', 'Built from 1948 to 1990', 'Well over three million were made'],
    pill: 'The 2CV started from one clear brief: two farmers, a ploughed field and a basket of eggs. Write the brief for your next hour in one line, like “finish chapter 4 questions”.',
  },
  'willys-mb': {
    tag: 'The jeep that went to war',
    story:
      'In 1941 the US Army wanted a light, go-anywhere vehicle. The Willys MB, with a near-identical version built by Ford, was the answer: four-wheel drive, a fold-flat windscreen and a very simple engine. Soldiers used it to carry messages, supplies and the wounded. Willys built roughly 360,000 of them, and after the war the idea became the Jeep brand and cars like India’s Mahindra Thar.',
    facts: ['Four-wheel drive and a 60 hp engine', 'Willys built roughly 360,000 during the war', 'Ford built a near-identical version, the GPW'],
    pill: 'The Willys Jeep won by being simple and reliable, not fancy. Make a plan so simple you’ll follow it: three topics, one per block.',
  },
  'trabant-601': {
    tag: 'East Germany’s plastic car',
    story:
      'The Trabant was the car of East Germany. Its body panels were made of Duroplast, a tough plastic reinforced with cotton waste and resin, because steel was scarce. A tiny two-stroke, two-cylinder engine pushed it along in a cloud of blue smoke, and the waiting list for a new one could last for years. When the Berlin Wall fell in 1989, thousands of Trabants headed west and became a symbol of that moment.',
    facts: ['Body made of Duroplast, a plastic reinforced with cotton waste', 'A 594 cc, two-stroke, two-cylinder engine of roughly 25 hp', 'The 601 stayed in production from 1964 to 1990'],
    pill: 'The Trabant was made from whatever material was available. Use what you have: your notes, one past paper and a quiet corner are enough.',
  },
  'reliant-robin': {
    tag: 'Three wheels, big laughs',
    story:
      'The Reliant Robin is a British three-wheeler with a fibreglass body, built in Tamworth, England. Its single front wheel makes it famous for tipping over in sharp corners, a joke the TV show Top Gear loved with a rolling Robin. But three-wheelers were once a clever loophole in Britain: they were taxed at motorcycle rates, so they were cheaper than a normal car to run.',
    facts: ['Fibreglass body, built in Tamworth, England', 'One wheel at the front, two at the back', 'Three-wheelers were once taxed like motorcycles in Britain'],
    pill: 'The Reliant Robin is wobbly, and it kept going anyway. If you missed a study day, don’t quit: start again today.',
  },
  'ford-mustang': {
    tag: 'The car that invented the pony car',
    story:
      'Ford launched the Mustang in April 1964 and it was an instant sensation: a sporty, affordable coupe for young buyers. Ford sold more than 400,000 in the first year, passed a million by March 1966, and created a whole new class called the pony car. The name comes, depending on who tells the story, from the horse or from the Second World War P-51 fighter plane. More than sixty years on, it is still in production.',
    facts: ['Launched in April 1964', 'Over 400,000 sold in the first year, a record for one model', 'Created the “pony car” class'],
    pill: 'The Mustang started strong and then kept delivering year after year. Start strong today by doing the hardest question first, then keep going.',
  },
  'porsche-911': {
    tag: 'Sixty years of the same idea',
    story:
      'The 911 debuted in 1963 as the 901, but Peugeot owned the rights to three-digit names with a zero in the middle, so Porsche changed it to 911. Its engine sits behind the rear axle, a layout that sounds wrong for handling, yet Porsche kept refining it for six decades until it worked brilliantly. In 2017 the one-millionth 911 was built.',
    facts: ['Unveiled in 1963 as the 901, renamed 911 after Peugeot objected', 'Engine mounted behind the rear axle', 'The one-millionth 911 was built in 2017'],
    pill: 'Porsche improved the same 911 for sixty years instead of starting over. Improve your notes a little today: fix one page rather than rewriting everything.',
  },
  'shelby-cobra': {
    tag: 'A British frame with an American heart',
    story:
      'Texas racing driver Carroll Shelby, who co-won Le Mans in 1959, had a plan: put a big American Ford V8 into a light British AC Ace. The first Cobra of 1962 was brutally quick for its size. A few years later the Cobra Daytona Coupe helped Shelby American beat Ferrari to the 1965 world GT manufacturers’ title, a giant win for a small team.',
    facts: ['Carroll Shelby co-won Le Mans in 1959 as a driver', 'A British AC Ace body with a Ford V8 engine', 'Cobra Daytona Coupes beat Ferrari to the 1965 GT title'],
    pill: 'Carroll Shelby didn’t wait for a perfect car; he put a Ford engine in the one he had. Don’t wait for a perfect plan: start with what you have today.',
  },
  'delorean-dmc-12': {
    tag: 'The time machine',
    story:
      'The DeLorean DMC-12 had an unpainted stainless-steel body, gull-wing doors and a rear engine. It was built in Northern Ireland in 1981 and 1982, the company collapsed soon after, and only around 9,000 cars were made. Then Back to the Future (1985) made it the most famous time machine in cinema, and the car became a legend long after it stopped being built.',
    facts: ['Unpainted stainless-steel body panels', 'Gull-wing doors', 'Only around 9,000 were built'],
    pill: 'The DeLorean flopped at first and became a legend later. One bad test result isn’t the end: learn from it and keep studying.',
  },
  'mazda-mx-5': {
    tag: 'The roadster everyone can afford',
    story:
      'When the first MX-5 (known as the Miata in America) arrived in 1989, Mazda brought back the idea of a small, light, affordable open-top sports car, the kind British roadsters used to be. It is rear-wheel drive and light, built around the idea that fun comes from balance, not horsepower. Guinness World Records lists it as the best-selling two-seat sports car ever.',
    facts: ['Launched in 1989', 'Rear-wheel drive and light, with close to 50:50 weight balance', 'Guinness lists it as the best-selling two-seat sports car ever'],
    pill: 'The MX-5 is fun because it’s balanced, not powerful. Balance your day: a study block, a short break, then sleep. All-nighters make you slower.',
  },
  'nissan-gtr': {
    tag: 'Godzilla',
    story:
      'The Skyline GT-R of 1989 dominated racing so completely that the Australian press nicknamed it “Godzilla”. The modern R35 GT-R, launched in 2007, kept the idea alive: a twin-turbo V6, clever all-wheel drive and a rear-mounted gearbox, delivering supercar speed for far less money than a supercar.',
    facts: ['Nicknamed “Godzilla” by the Australian press', 'The R35 GT-R launched in 2007', 'Twin-turbo V6 with all-wheel drive'],
    pill: 'The GT-R earned the name Godzilla by winning, not by boasting. Let your marks do the talking: put in the quiet hour today.',
  },
  'land-rover-defender': {
    tag: 'Built after the war, for the farm',
    story:
      'Maurice Wilks, Rover’s chief designer, had an old war-surplus Willys Jeep on his farm in Wales. The story goes that he sketched a British answer in the sand of a beach, and the Land Rover launched at the Amsterdam Motor Show in 1948. Steel was scarce after the war, so it used aluminium-alloy panels. The same boxy design, later named Defender, carried on until 2016.',
    facts: ['Launched at the 1948 Amsterdam Motor Show', 'Aluminium body panels because steel was scarce', 'The original Defender stayed in production until 2016'],
    pill: 'The first Land Rover was kept simple, so it lasted for decades. Choose a study plan simple enough to follow every day this week.',
  },
  'bugatti-veyron': {
    tag: 'The first 1,000-horsepower road car',
    story:
      'When the Veyron arrived in 2005, nobody had built a road car like it: an 8.0-litre W16 engine with four turbochargers and about 1,000 PS, enough for over 400 km/h. It is named after Pierre Veyron, the Bugatti driver who co-won Le Mans in 1939. Engineers had to invent new cooling and special tyres just to make it safe at those speeds.',
    facts: ['An 8.0-litre W16 engine with four turbochargers', 'Named after Pierre Veyron, who co-won Le Mans in 1939', 'About ten radiators keep it cool'],
    pill: 'The Veyron needs ten radiators to stay cool at full power. Even the strongest need cooling: take your short break so you don’t burn out.',
  },
  'bugatti-chiron': {
    tag: '300 mph and beyond',
    story:
      'The Chiron replaced the Veyron in 2016, with about 1,500 PS from a W16 engine of the same 8.0-litre size, now with two-stage turbocharging. In 2019, a near-production Chiron prototype driven by Andy Wallace became the first car to pass 300 mph, reaching 490.48 km/h. It is named after Louis Chiron, a racing driver from Monaco.',
    facts: ['Launched in 2016 with about 1,500 PS', 'A Chiron prototype passed 300 mph (490.48 km/h) in 2019', 'Named after racing driver Louis Chiron of Monaco'],
    pill: 'The Chiron took the Veyron’s idea and pushed it further. Do the same with your own best: beat it by ten minutes today.',
  },
  'koenigsegg-jesko': {
    tag: 'A Swedish hypercar named for a dad',
    story:
      'Koenigsegg is a small Swedish company founded by Christian von Koenigsegg in 1994. The Jesko, shown in 2019, is named after his father, Jesko von Koenigsegg. It uses a 5.0-litre twin-turbo V8 and a nine-speed gearbox called the Light Speed Transmission, which can jump from almost any gear to the one it needs almost instantly.',
    facts: ['Named after the founder’s father, Jesko', 'The Light Speed Transmission: nine gears, multiple clutches', 'Up to about 1,600 hp on E85 fuel'],
    pill: 'Koenigsegg began as a small team with a big goal. Small starts are fine: begin with one 25-minute block on your most important subject.',
  },
  'ferrari-laferrari': {
    tag: 'The hybrid with a V12',
    story:
      'LaFerrari, Italian for “The Ferrari”, was revealed in 2013 as Ferrari’s most extreme road car yet: a 6.3-litre V12 plus an electric motor, a system called HY-KERS, for about 950 hp together. Only 499 were built, plus one extra that was auctioned in December 2016 for around seven million dollars to help earthquake relief in Italy.',
    facts: ['Revealed in 2013, the name means “The Ferrari”', 'A V12 plus an electric motor, about 950 hp together', 'The 500th car sold for about $7 million for earthquake relief'],
    pill: 'LaFerrari pairs a petrol engine with an electric motor to get the most out of both. Pair hard focus with proper rest to get the most out of both.',
  },
  'mclaren-p1': {
    tag: 'One of the “holy trinity”',
    story:
      'The McLaren P1 (2013) is often grouped with the Porsche 918 Spyder and LaFerrari as the “holy trinity” of hybrid hypercars. A 3.8-litre twin-turbo V8 and an electric motor give about 903 hp, and clever aerodynamics, including a rear wing that moves, press it onto the road at speed. McLaren built only 375 of them.',
    facts: ['A V8 plus an electric motor, about 903 hp', 'Active aerodynamics, including a moving rear wing', 'Only 375 were built'],
    pill: 'The P1 is fast because many parts work together: engine, motor and aerodynamics. Your results come the same way: study, sleep and food together.',
  },
  'lamborghini-aventador': {
    tag: 'Named after a fighting bull',
    story:
      'Lamborghini names most of its cars after famous fighting bulls, and the Aventador (2011) takes its name from a bull that fought in Zaragoza, Spain, in 1993 and was celebrated for its courage. It has a 6.5-litre V12, a carbon-fibre core and scissor doors that swing upwards. The badge is a bull too: founder Ferruccio Lamborghini was born under the sign of Taurus.',
    facts: ['Named after a bull that fought in Zaragoza in 1993', 'A 6.5-litre naturally aspirated V12', 'Founder Ferruccio Lamborghini was a Taurus'],
    pill: 'Lamborghini named it after a bull famous for courage. Be brave and start with the chapter you’ve been avoiding.',
  },
  'tesla-model-s': {
    tag: 'Ludicrous. And then Plaid.',
    story:
      'The Model S (2012) proved that electric cars could be fast, long-range and desirable. The Plaid version, launched in 2021, has three electric motors making about 1,020 hp, and Tesla claims 0 to 60 mph in under two seconds. The name “Plaid” is a nod to the film Spaceballs, where “ludicrous speed” isn’t enough and the ship goes plaid.',
    facts: ['The Model S launched in 2012', 'Three electric motors, about 1,020 hp', 'The name “Plaid” nods to the movie Spaceballs'],
    pill: 'The Model S Plaid made yesterday’s “ludicrous” look ordinary. Make last week’s study total your new normal, then add a little.',
  },
  'rimac-nevera': {
    tag: 'From a home-built electric BMW to a hypercar',
    story:
      'Mate Rimac, from Croatia, started with a home-built electric BMW that went on to break electric-car records. That project grew into Rimac Automobili, and the Nevera, revealed in 2021, has four electric motors, about 1,914 hp and reaches 60 mph in under two seconds. “Nevera” is a Croatian word for a sudden Mediterranean storm.',
    facts: ['Mate Rimac started with a home-built electric BMW', 'Four electric motors, about 1,914 hp', '“Nevera” means a sudden storm in Croatian'],
    pill: 'Rimac started with a home-built electric car and grew from there. You don’t need a perfect setup: a desk and a timer are enough to start.',
  },
};
