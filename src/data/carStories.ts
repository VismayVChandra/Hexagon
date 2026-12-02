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
  'maruti-wagon-r': {
    tag: 'The tall boy of Indian roads',
    story:
      'The Wagon R is a tall, boxy hatchback that stands out for how much space it packs into a small footprint. The first Suzuki Wagon R appeared in Japan in 1993, and Maruti brought it to India in 1999. Its upright shape gives generous headroom and an easy seating position, which is why it became a favourite with families and fleets alike.',
    facts: ['The first Wagon R appeared in Japan in 1993', 'Launched in India in 1999', 'A tall body gives lots of headroom in a small footprint'],
    pill: 'The Wagon R gets more room by building upwards, not outwards. Get more from your next hour the same way: go deeper into one topic instead of skimming five.',
  },
  'hyundai-creta': {
    tag: 'The compact SUV that took over',
    story:
      'Hyundai launched the Creta in India in 2015, and it quickly became one of the best-selling compact SUVs in the country. It arrived at the right moment: Indian buyers wanted something taller and bolder than a hatchback, but not a huge car. A second generation followed in 2020, and the Creta name is now used in many other countries too.',
    facts: ['Launched in India in 2015', 'The second generation arrived in 2020', 'Sold in many countries under the Creta name'],
    pill: 'The Creta won buyers by being the right size at the right time. Match your study to the time you really have: a focused 25 minutes today beats a plan for three hours you won’t get.',
  },
  'kia-seltos': {
    tag: 'Kia’s first car in India',
    story:
      'Kia entered India in 2019 with the Seltos, built at its plant in Anantapur, Andhra Pradesh. It was a first impression for a new brand in a crowded market, and it worked: the Seltos sold strongly from the start. Kia built its Indian reputation on one very good car before launching any others.',
    facts: ['Launched in India in 2019', 'Built at Kia’s plant in Anantapur, Andhra Pradesh', 'The first Kia model sold in India'],
    pill: 'Kia built its name in India with one very good car. Do the same with one subject: make it your strongest before you spread to the next.',
  },
  'renault-kwid': {
    tag: 'Designed with India in mind',
    story:
      'The Kwid launched in India in 2015 with the look of a small SUV at the price of a hatchback. Renault developed it largely in India, at its engineering and design centres in India, and then sold it in other countries too. Its high ground clearance suits rough roads, and its tall stance gives it a bolder presence than most cars in its class.',
    facts: ['Launched in India in 2015', 'Largely developed at Renault’s centres in India', 'High ground clearance for rough roads'],
    pill: 'Renault designed the Kwid for the roads it would actually drive on. Plan for the exam you will actually face: do one past paper today.',
  },
  'suzuki-jimny': {
    tag: 'A tiny 4x4 with a huge reputation',
    story:
      'The first Suzuki Jimny appeared in Japan in 1970 and has stayed true to one idea ever since: a small, light off-roader with a ladder frame and proper four-wheel drive. Its short length and low weight let it go places much bigger SUVs can’t. The fourth generation arrived in 2018, and a five-door version was launched in India in 2023.',
    facts: ['The first Jimny appeared in 1970', 'A ladder frame with four-wheel drive and a low range', 'The fourth generation launched in 2018'],
    pill: 'The Jimny can go where bigger SUVs can’t because it carries less weight. Carry less into your study: one subject, one goal, one hour.',
  },
  'honda-civic': {
    tag: 'The small car that made Honda big in America',
    story:
      'Honda launched the Civic in 1972, and when the 1973 oil crisis made fuel economy matter, it was ready: small, efficient and well built. In the mid-1970s its CVCC engine met strict US emissions rules without a catalytic converter, which surprised the whole industry. Over the decades the Civic grew into one of the world’s best-known compact cars.',
    facts: ['Launched in 1972', 'The CVCC engine met US emissions rules without a catalytic converter', 'Honda built it small and efficient just before fuel prices jumped'],
    pill: 'Honda was ready when the oil crisis hit because it had already built an efficient car. Be ready for your exam by studying a little before the pressure starts.',
  },
  'toyota-corolla': {
    tag: 'The best-selling name in car history',
    story:
      'The Corolla debuted in 1966 as a simple, affordable, reliable family car. It kept those three promises through twelve generations and became the best-selling car nameplate in history: Toyota sold its 50-millionth Corolla in July 2021. It shows that being dependable, again and again, can matter more than being exciting.',
    facts: ['Launched in 1966', 'Toyota sold its 50-millionth Corolla in 2021', 'Twelve generations so far'],
    pill: 'The Corolla sold more than any other car by being dependable year after year. Be dependable too: the same two focused hours, at the same time, every day.',
  },
  'tesla-model-3': {
    tag: 'The electric car for everyone',
    story:
      'Tesla began delivering the Model 3 in 2017 as its first car aimed at ordinary buyers rather than the wealthy. It was cheaper than the Model S and had a minimalist interior built around one large touchscreen. Production at first was famously difficult, but the Model 3 went on to become one of the world’s best-selling electric cars.',
    facts: ['First deliveries in 2017', 'One central touchscreen replaces most of the buttons', 'One of the world’s best-selling electric cars'],
    pill: 'Tesla’s first Model 3 production was a mess, and they kept fixing it until it worked. If your first week of studying is messy, fix it and keep going.',
  },
  'audi-a3': {
    tag: 'Premium in a small package',
    story:
      'Audi launched the A3 in 1996 as a premium compact hatchback, built on a platform shared with the Volkswagen Golf. The idea was to give small-car buyers a better interior and a more refined feel. Later versions added a sedan, a cabriolet and a plug-in hybrid, and the A3 helped define the premium compact class.',
    facts: ['Launched in 1996', 'Shares its platform family with the VW Golf', 'Later versions added a sedan, a cabriolet and a plug-in hybrid'],
    pill: 'The A3 shares its bones with the Golf but earns more through quality of finish. Same time, better finish: spend five minutes at the end of each session tidying your notes.',
  },
  'mercedes-a-class': {
    tag: 'The car that failed the moose test',
    story:
      'On 21 October 1997, Swedish magazine Teknikens Värld tipped over a brand-new Mercedes A-Class in a sharp swerve known as the elk or moose test. It was a very public embarrassment. Mercedes responded: it fitted new tyres and made electronic stability control standard from February 1998, then retested the car in front of journalists, and it passed. The episode helped bring stability control to ordinary cars.',
    facts: ['Launched in 1997', 'The elk test rollover was on 21 October 1997', 'Stability control became standard on it from February 1998'],
    pill: 'Mercedes turned a very public failure into a fix that made the car safer. Treat a bad mock-test result the same way: find the exact question you missed and redo it.',
  },
  'skoda-octavia': {
    tag: 'From bicycles to bestseller',
    story:
      'Škoda began in 1895 as Laurin & Klement, a Czech company making bicycles, and later cars. The Octavia name first appeared in 1959, and the modern Octavia launched in 1996 after Volkswagen took over the company. Practical, roomy and good value, it grew into one of the best-selling cars in Central Europe.',
    facts: ['Škoda started in 1895 as Laurin & Klement, a bicycle maker', 'The first Octavia dates from 1959', 'The modern Octavia launched in 1996'],
    pill: 'Škoda started with bicycles and ended up building cars. Start with the easy exercises today and work up to the hard ones.',
  },
  'bmw-3-series': {
    tag: 'The Ultimate Driving Machine',
    story:
      'The 3 Series arrived in 1975 and set the standard for the sporty small sedan: rear-wheel drive, a weight split close to 50:50 and precise steering. BMW’s famous slogan, “The Ultimate Driving Machine”, was built largely on this car. For decades, other brands’ sporty sedans have been compared with it.',
    facts: ['Launched in 1975', 'Rear-wheel drive with a weight split close to 50:50', 'Now in its seventh generation'],
    pill: 'The 3 Series is balanced: its weight is shared almost equally front to back. Balance your subjects too: give each one a block this week, not just your favourite.',
  },
  'bmw-x5': {
    tag: 'The luxury SUV that drove like a car',
    story:
      'BMW launched the X5 in 2000 and called it a Sports Activity Vehicle, not an SUV, because it was built to handle like a BMW car while staying tall and spacious. It is made at BMW’s plant in Spartanburg, South Carolina, in the United States. The X5 helped make the luxury SUV a standard type of car.',
    facts: ['Launched in 2000', 'BMW calls it a “Sports Activity Vehicle”', 'Built in Spartanburg, South Carolina'],
    pill: 'BMW built the X5 to be two things at once: roomy and sharp. You can be both too: take real breaks and still do focused blocks.',
  },
  'bmw-m4': {
    tag: 'Made by BMW’s motorsport division',
    story:
      'BMW’s M division began in 1972 as BMW Motorsport GmbH, a small team making racing cars. It later turned to road cars, and the M4, which took that name in 2014, is its sporty coupe. The M4 uses a turbocharged six-cylinder engine and is a favourite on both the road and the track.',
    facts: ['BMW M began in 1972', 'The M4 name arrived in 2014', 'Powered by a turbocharged six-cylinder engine'],
    pill: 'BMW M started as a small racing team and grew into a famous brand. Small, serious practice grows into big skills: ten minutes of past-paper questions a day adds up.',
  },
  'audi-r8': {
    tag: 'Iron Man’s car',
    story:
      'The R8, launched in 2006, was Audi’s first mid-engine road supercar, and it borrowed its name from the R8 race car that won Le Mans again and again. Its V10 version shares an engine family with the Lamborghini Gallardo. It also became a film star when Tony Stark drove one in the first Iron Man film in 2008.',
    facts: ['Launched in 2006', 'Named after Audi’s Le Mans-winning R8 race car', 'Tony Stark drives one in Iron Man (2008)'],
    pill: 'The road R8 borrowed its name from a car that won Le Mans again and again. Borrow from your own best session: repeat what worked last time.',
  },
  'audi-q7': {
    tag: 'Audi’s first SUV',
    story:
      'The Q7 arrived in 2005 as Audi’s first SUV and a rival to the BMW X5. It could seat seven and used Audi’s quattro all-wheel drive. The Q in its name stands for quattro, and the car began Audi’s long line of Q-series SUVs.',
    facts: ['Launched in 2005', 'Audi’s first SUV', 'Seats up to seven'],
    pill: 'The Q7 was Audi’s first try at a new kind of car, and it opened a whole range. Try a new method today, like explaining the topic out loud, and see if it opens up your revision.',
  },
  'mercedes-c-class': {
    tag: 'The Baby Benz grows up',
    story:
      'The C-Class replaced the Mercedes 190, nicknamed the Baby Benz, in 1993 and became one of the brand’s best-selling models. It offered Mercedes comfort and safety in a smaller, more affordable sedan. For many buyers it was their first Mercedes, which is why it has been called the way into the three-pointed star.',
    facts: ['Launched in 1993', 'Replaced the 190, nicknamed the Baby Benz', 'One of Mercedes’s best-selling models'],
    pill: 'The C-Class is the way into a big brand. Your first 25 minutes is the way into a big topic: just begin.',
  },
  'porsche-macan': {
    tag: 'A tiger dressed as a sports car',
    story:
      'Porsche introduced the Macan in 2014, a compact SUV with the handling of a sports car. “Macan” comes from the Indonesian word for tiger. It was a gamble for a company famous for the 911, but the Macan became one of Porsche’s best-selling models and helped pay for its sports cars.',
    facts: ['Launched in 2014', '“Macan” means tiger in Indonesian', 'One of Porsche’s best-selling models'],
    pill: 'Porsche took a risk on an SUV and it ended up paying for the sports cars it loves. Do the less exciting subject first today, and it will pay for the fun one.',
  },
  'jaguar-f-type': {
    tag: 'The E-Type’s successor',
    story:
      'The F-Type arrived in 2013 as the spiritual successor to the Jaguar E-Type of 1961, a car often called one of the most beautiful ever made. It is a two-seat sports car with a loud, distinctive exhaust note. Its design echoes the E-Type, with the long bonnet and short tail.',
    facts: ['Launched in 2013', 'The successor in spirit to the 1961 E-Type', 'Known for its loud exhaust note'],
    pill: 'The F-Type carried a 50-year-old idea into a new car. Revisit old notes today: what you learnt last term is your own E-Type.',
  },
  'dodge-challenger': {
    tag: 'Old-school muscle, brought up to date',
    story:
      'The Dodge Challenger first appeared in 1970 and returned in 2008 with styling taken straight from the original. Its most extreme versions were the 2018 SRT Demon, with 808 hp on pump fuel and 840 hp on race fuel, and the 2023 Demon 170, which made 1,025 hp on E85 and was the last of the line. The Challenger bowed out after 15 years back on the market.',
    facts: ['The first Challenger was in 1970, revived in 2008', 'The 2018 Demon made 808 hp on pump fuel and 840 on race fuel', 'The final Demon 170 (2023) made 1,025 hp on E85'],
    pill: 'The Challenger came back after decades by being itself, only more so. Come back to a topic you dropped and give it a second go.',
  },
  'datsun-240z': {
    tag: 'The sports car for ordinary people',
    story:
      'Nissan sold it as the Datsun 240Z in many markets and as the Fairlady Z in Japan from 1969. It was fast, good-looking and cheap at a time when sports cars were expensive and often unreliable. It started the Z family, which Nissan still builds today.',
    facts: ['Launched in 1969, as the Fairlady Z in Japan', 'A 2.4-litre straight-six engine', 'The Z family is still made today'],
    pill: 'The 240Z made a fun car affordable. Make studying easier to start: put your book out tonight so tomorrow you can begin in one move.',
  },
  'lancia-delta-integrale': {
    tag: 'Six world titles in a row',
    story:
      'The Lancia Delta Integrale won the World Rally Championship for manufacturers six years in a row, from 1987 to 1992, which is still a record. It was a small family hatchback turned into a rally monster with turbo power and all-wheel drive. Road versions let ordinary drivers have something close to the rally car.',
    facts: ['Six manufacturers’ titles in a row, 1987 to 1992', 'Turbocharged with all-wheel drive', 'Started life as a small family hatchback'],
    pill: 'The Integrale won six titles in a row, one season at a time. Don’t plan the whole exam period: win today’s session.',
  },
  'subaru-wrx-sti': {
    tag: 'Rally blue and gold',
    story:
      'Subaru’s Impreza WRX STI came out of rallying. Colin McRae won the 1995 World Rally Championship drivers’ title in a Subaru Impreza, and the blue-and-gold road cars brought that feeling to ordinary drivers. Its horizontally opposed “boxer” engine sits low in the car and gives it a low centre of gravity.',
    facts: ['Colin McRae won the 1995 WRC title in an Impreza', 'A horizontally opposed “boxer” engine', 'All-wheel drive'],
    pill: 'The boxer engine sits low, so the car stays stable. A steady routine keeps you stable too: same wake-up time, same first task.',
  },
  'mitsubishi-lancer-evolution': {
    tag: 'Four titles for Tommi',
    story:
      'Tommi Mäkinen won four World Rally Championship drivers’ titles in a row, from 1996 to 1999, in a Mitsubishi Lancer Evolution. The Evo was a family sedan reworked with turbocharged power, all-wheel drive and clever differentials. Mitsubishi built ten generations before it ended in 2016.',
    facts: ['Mäkinen won the WRC drivers’ title four times in a row, 1996 to 1999', 'Ten generations, Evolution I to X', 'Production ended in 2016'],
    pill: 'Mäkinen won four titles in a row by being consistent, not by peaking once. A steady hour every day beats one big weekend.',
  },
  'volvo-xc90': {
    tag: 'The company that gave away the seat belt',
    story:
      'Volvo launched the XC90 in 2002, a big family SUV built around its reputation for safety. That reputation has a famous origin: in 1959 Volvo engineer Nils Bohlin invented the three-point seat belt, and Volvo opened the patent so that any carmaker could use it. It has been credited with saving at least a million lives.',
    facts: ['The XC90 launched in 2002', 'Nils Bohlin invented the three-point seat belt for Volvo', 'Volvo opened the patent to all carmakers'],
    pill: 'Volvo gave the seat belt away because safety mattered more than profit. Share your notes with a friend today: explaining something is the quickest way to learn it.',
  },
  'tesla-model-y': {
    tag: 'The world’s best-selling car',
    story:
      'The Model Y, an electric crossover related to the Model 3, began deliveries in 2020. In 2023 it became the best-selling car of any kind in the world, the first electric car ever to do so, according to industry data. Tesla uses very large single castings for parts of its body, which replace many small parts and make the car simpler to build.',
    facts: ['Deliveries began in 2020', 'The world’s best-selling car in 2023, the first EV to be so', 'Large cast parts replace many small ones'],
    pill: 'Tesla simplified the Model Y by replacing many small parts with a few big ones. Simplify your notes: turn a page of small points into one clear diagram.',
  },
  'ferrari-488': {
    tag: 'The turbo returns',
    story:
      'The 488 GTB, launched in 2015, was Ferrari’s first mid-engine V8 with turbochargers since the legendary F40. Turbos let the 3.9-litre engine make 670 PS, with more power and better efficiency than the naturally aspirated engine it replaced. The name 488 comes from the size of each cylinder, about 488 cc.',
    facts: ['Launched in 2015', 'The first turbocharged mid-engine Ferrari V8 since the F40', 'The name comes from 488 cc per cylinder'],
    pill: 'Ferrari added turbos to get more from the same size of engine. Add a technique, like recalling without peeking, to get more from the same hour.',
  },
  'lamborghini-huracan': {
    tag: 'A bull with a V10',
    story:
      'The Huracán replaced the Gallardo in 2014. Its name comes from a Spanish fighting bull of 1879 that was known for its courage. A 5.2-litre V10 sits behind the seats and drives all four wheels. Lamborghini names most of its cars after bulls, and its badge is a charging one.',
    facts: ['Launched in 2014', 'Named after a fighting bull from 1879', 'A 5.2-litre V10 with all-wheel drive'],
    pill: 'The Huracán’s bull was famous for courage. Start the hard chapter now: courage only has to last the first five minutes.',
  },
  'lamborghini-urus': {
    tag: 'A super SUV',
    story:
      'The Urus, launched in 2018, put Lamborghini’s sports-car attitude into an SUV. Its name comes from the urus, or aurochs, the extinct wild ox that is the ancestor of domestic cattle. Lamborghini had built a rugged SUV before, the LM002 of the 1980s, but the Urus brought the idea to a far bigger audience and became its best-selling model.',
    facts: ['Launched in 2018', 'Named after the urus, the extinct ancestor of domestic cattle', 'Its predecessor in spirit was the LM002 of the 1980s'],
    pill: 'Lamborghini went back to an idea from the 1980s and made it work this time. Retry a method you gave up on, with what you know now.',
  },
  'rolls-royce-phantom': {
    tag: 'Two men who met in Manchester',
    story:
      'On 4 May 1904, Charles Rolls, a car dealer, was introduced to Henry Royce, an engineer, at a hotel in Manchester. Royce built the cars and Rolls sold them, and the company became Rolls-Royce Limited in 1906. The Phantom name, first used in 1925, has stood for the company’s top car ever since, and the Spirit of Ecstasy figure on the bonnet dates from 1911.',
    facts: ['Rolls and Royce met in 1904; the company was formed in 1906', 'The Phantom name dates from 1925', 'The Spirit of Ecstasy figure dates from 1911'],
    pill: 'Rolls and Royce were stronger together: one built, one sold. Find a study partner and quiz each other for 20 minutes.',
  },
  'corvette-c8': {
    tag: 'The Corvette finally goes mid-engine',
    story:
      'Chevrolet has built the Corvette since 1953, but for decades its engine always sat at the front. Engineer Zora Arkus-Duntov championed a mid-engine Corvette, but he never saw one reach production. It finally arrived with the C8 in 2020, and its balance and grip jumped dramatically.',
    facts: ['The Corvette launched in 1953', 'The C8, in 2020, is the first mid-engine production Corvette', 'Zora Arkus-Duntov pushed for a mid-engine Corvette for years'],
    pill: 'It took Chevrolet decades to make the change an engineer wanted. If a better way of studying occurs to you, try it this week instead of waiting.',
  },
  'aston-martin-vantage': {
    tag: 'Where Aston got its name',
    story:
      'Aston Martin took its name from Lionel Martin, whose cars raced at the Aston Hill climb near Aston Clinton, England, in the early 1900s. The Vantage name has marked its sportiest models for decades. James Bond’s Aston Martin DB5 first appeared on screen in Goldfinger in 1964, which made the brand famous around the world.',
    facts: ['Named partly after the Aston Hill climb', 'Vantage marks the sportiest Astons', 'James Bond’s DB5 first appeared in Goldfinger, 1964'],
    pill: 'Lionel Martin took the name of the hill he loved to race on. Name your hardest topic out loud today, then take it on.',
  },
  'pagani-huayra': {
    tag: 'The god of the wind',
    story:
      'Horacio Pagani, born in Argentina, builds supercars in Italy. His Huayra, shown in 2011, is named after Huayra-tata, a wind god of the Andes. It has a twin-turbo V12 built for it by Mercedes-AMG, and its aerodynamics adjust as it drives. Pagani often says he wants his cars to be both art and science.',
    facts: ['Revealed in 2011', 'Named after the Andean wind god Huayra-tata', 'A twin-turbo Mercedes-AMG V12'],
    pill: 'Pagani treats his cars as both art and science. Study the same way: understand the principle first, then practise problems.',
  },
  'porsche-918': {
    tag: 'Under seven minutes',
    story:
      'On 4 September 2013, the Porsche 918 Spyder lapped the Nürburgring Nordschleife in 6 minutes 57 seconds, the first road car to go under seven minutes. It is a plug-in hybrid with a V8 and two electric motors. Porsche limited production to 918 cars, matching its name.',
    facts: ['Lapped the Nürburgring in 6:57 in 2013', 'A plug-in hybrid: a V8 plus two electric motors', 'Production was limited to 918 cars'],
    pill: 'Seven minutes sounded impossible until Porsche beat it. Pick a target that feels impossible, like finishing a past paper in time, and try it once.',
  },
  'aston-martin-valkyrie': {
    tag: 'Designed by an F1 genius',
    story:
      'The Valkyrie was designed with Adrian Newey, the Formula 1 engineer behind many championship-winning cars. It presses itself onto the road using tunnels under the car rather than huge wings. A 6.5-litre naturally aspirated V12 by Cosworth revs to around 11,000 rpm. It is a road car built with a race car’s thinking.',
    facts: ['Co-designed with F1 engineer Adrian Newey', 'A 6.5-litre naturally aspirated Cosworth V12', 'Uses tunnels under the car to press itself down'],
    pill: 'Newey solved speed with aerodynamics, not just more power. Don’t just study longer; fix what slows you down, like phone notifications.',
  },
  'gordon-murray-t-50': {
    tag: 'The fan car',
    story:
      'Gordon Murray designed the McLaren F1 of 1992, long regarded as one of the greatest cars ever made. His T.50 is a successor in spirit: lightweight, with the driver sitting in the middle and a large fan at the back that boosts the grip. Its Cosworth V12 revs to 12,100 rpm, a record for a production car. Only 100 are being built.',
    facts: ['Designed by Gordon Murray, creator of the McLaren F1', 'The driver sits in the middle, with a passenger on each side', 'Its V12 revs to 12,100 rpm'],
    pill: 'Murray put the driver in the middle so everything else could be right. Put your hardest task in the middle of your best-energy time.',
  },
  'w-motors-lykan-hypersport': {
    tag: 'The car that jumped between skyscrapers',
    story:
      'In the 2015 film Furious 7, a Lykan HyperSport crashes through one skyscraper in Abu Dhabi and into another, a scene that made the car famous. It was built by W Motors, a company founded by Lebanese engineers and based in Dubai. Only seven road cars were planned, at about 3.4 million dollars each. The stunts used replica cars.',
    facts: ['Appears in Furious 7 (2015)', 'Only seven road cars were planned', 'About $3.4 million each'],
    pill: 'That jump looked impossible but was planned scene by scene. Plan your next hour step by step and the hard part looks easier.',
  },
  'smart-fortwo': {
    tag: 'Swatch meets Mercedes',
    story:
      'The name Smart stands for Swatch Mercedes ART, because the idea began with Swatch watch founder Nicolas Hayek and was built with Mercedes-Benz. The ForTwo is only about 2.5 metres long and seats two, so it can squeeze into parking spots other cars pass by. It was made for crowded cities.',
    facts: ['Smart stands for Swatch Mercedes ART', 'About 2.5 metres long', 'Seats two'],
    pill: 'Smart is small on purpose: it’s made for crowded cities. Make your study small for a crowded week: one subject, 25 minutes.',
  },
  'wuling-hongguang-mini-ev': {
    tag: 'The tiny EV that topped China’s sales',
    story:
      'Wuling’s Hongguang Mini EV launched in China in July 2020 at a starting price of around 28,800 yuan, about 4,000 dollars. It is only about 2.9 metres long, but it became the best-selling electric car in China. It proved that many people wanted a small, cheap electric car for short city trips.',
    facts: ['Launched in China in 2020', 'Started at around 28,800 yuan', 'Passed a million sales by early 2023'],
    pill: 'The Mini EV won because it did one small job really well. Pick one small job today and do it really well: finish one topic’s questions.',
  },
  'yugo-45': {
    tag: 'The cheapest new car in America',
    story:
      'Yugoslavia’s Zastava built the Yugo, and in 1985 it went on sale in the United States for $3,990, making it the cheapest new car there. Thousands of people queued to buy one. It was far from perfect and became a punchline, but it gave many families their first new car.',
    facts: ['Built by Zastava in Yugoslavia', 'Sold in the US from 1985 for $3,990', 'The cheapest new car in America at the time'],
    pill: 'The Yugo wasn’t perfect, but it got people moving at a price they could afford. A short, imperfect session beats none: start now.',
  },
  'lotus-emira': {
    tag: 'The last petrol Lotus',
    story:
      'The Emira, revealed in 2021, is the last Lotus with a petrol engine, as the company moves to electric cars. Lotus’s founder, Colin Chapman, is often credited with the rule “simplify, then add lightness”. The Emira keeps that spirit: light, nimble and tuned for handling rather than raw power.',
    facts: ['Revealed in 2021', 'Lotus’s last petrol-only car', 'Colin Chapman’s rule: “simplify, then add lightness”'],
    pill: 'Chapman’s rule was to simplify, then add lightness. Do the same to tonight’s plan: cut it to the three most important topics, then start.',
  },
  'ineos-grenadier': {
    tag: 'Born in a pub',
    story:
      'When the old Land Rover Defender ended production in 2016, British billionaire Jim Ratcliffe decided to build a successor himself. The idea was worked out in a London pub called The Grenadier, which gave the car its name. The Grenadier is a boxy 4x4 built on a ladder frame, with BMW six-cylinder engines.',
    facts: ['Planned in The Grenadier pub in London', 'Built with BMW six-cylinder engines', 'Meant as a successor in spirit to the original Defender'],
    pill: 'Ratcliffe saw a gap and built the car himself. If your syllabus has a gap, like a topic nobody explained, fill it yourself with one good source today.',
  },
  'maruti-baleno': {
    tag: 'One car, two badges',
    story:
      'Maruti launched the current Baleno hatchback in India in 2015, though Suzuki had used the Baleno name on earlier cars in the 1990s. In 2019 something unusual happened: Toyota began selling the same car as the Glanza, the first product of the Toyota and Suzuki partnership in India. Same car underneath, a different grille and badge on the outside.',
    facts: ['The current Baleno hatchback launched in India in 2015', 'Suzuki used the Baleno name in the 1990s too', 'Toyota sells the same car as the Glanza, from 2019'],
    pill: 'Two brands sold one car and both did well. Sharing works: compare your notes with a friend’s today and fill each other’s gaps.',
  },
  'mercedes-e-class': {
    tag: 'The letter that means fuel injection',
    story:
      'In 1993, Mercedes started putting an E in front of its mid-size models, so the car became an E 220 instead of a 220. The E comes from the German word for fuel injection, Einspritzung, because injection had by then become standard across Mercedes engines. The mid-size Mercedes line itself goes back much further, and the W124 of 1984 is often seen as the car that made the E-Class what it is.',
    facts: ['The E prefix was adopted in 1993', 'E refers to fuel injection (German: Einspritzung)', 'The W124 of 1984 is the ancestor many people point to'],
    pill: 'The E marks a technology that was once new and is now standard. Today’s hard topic is next month’s easy one: keep going and the E will come.',
  },
  'mercedes-gle': {
    tag: 'The first Mercedes built in America',
    story:
      'The GLE started life as the M-Class, launched in 1997. It was the first model built at Mercedes’s plant in Tuscaloosa, Alabama. In 2015 Mercedes renamed it the GLE to line up its SUV names with its sedans: the E in GLE links it to the E-Class. The car is the same idea under a new, tidier name.',
    facts: ['Launched in 1997 as the M-Class', 'The first model built at Mercedes’s plant in Tuscaloosa, Alabama', 'Renamed GLE in 2015'],
    pill: 'Mercedes tidied up its names without changing what the car does. Tidy up your notes today: clear headings and one page per topic make revision faster.',
  },
  'jeep-wagoneer': {
    tag: 'The wood-panelled pioneer',
    story:
      'The Jeep Wagoneer arrived in November 1962 as a 1963 model and stayed in production for 29 model years with almost the same body. With its wood-effect panels and comfortable interior, it helped create the idea of a luxury four-wheel-drive. The Super Wagoneer of 1966 pushed that idea further. Jeep brought the Wagoneer name back in 2021 with a new, much larger SUV.',
    facts: ['Introduced for the 1963 model year', 'Built from 1963 to 1991 with almost no body changes', 'Revived in 2021'],
    pill: 'The Wagoneer lasted nearly thirty years because the basic design was right. A good routine does the same: keep it unchanged and let it carry you.',
  },
  'mercedes-amg-gt': {
    tag: 'Two engineers and a rented garage',
    story:
      'AMG was founded in 1967 by two former Mercedes engineers, Hans Werner Aufrecht and Erhard Melcher. The name comes from their initials plus Großaspach, where Aufrecht was born, and they started by tuning Mercedes cars in a rented garage. The AMG GT, launched in 2014, was the first sports car AMG designed entirely itself. Its upright grille is called the Panamericana grille, after Mercedes’s wins in the Carrera Panamericana race in the 1950s.',
    facts: ['AMG = Aufrecht, Melcher, Großaspach', 'The AMG GT launched in 2014', 'Its grille is named after the Carrera Panamericana race'],
    pill: 'AMG began with two engineers and a rented garage. Your desk and one good hour are enough to start something big.',
  },
  'rolls-royce-ghost': {
    tag: 'A ghost from 1906',
    story:
      'Rolls-Royce’s first big success was the 40/50 hp, launched in 1906 and soon nicknamed the Silver Ghost for its quiet running and silvery paint. Its reliability in long trials built the company’s reputation, and it is often called the best car in the world of its day. Rolls-Royce brought the Ghost name back in 2009, with an all-new second generation following in 2020.',
    facts: ['The Silver Ghost launched in 1906', 'Its reliability in long trials built the company’s name', 'The modern Ghost arrived in 2009, the second generation in 2020'],
    pill: 'The Silver Ghost earned its fame by running reliably for a very long time. Long, quiet, repeated effort is what builds a reputation: study quietly for the whole hour.',
  },
  'mclaren-720s': {
    tag: 'The number is the horsepower',
    story:
      'The McLaren 720S, launched in 2017, is named for its power: 720 PS from a 4.0-litre twin-turbo V8. Its body is built around a carbon-fibre tub called the MonoCage II, which includes the roof, so the car is both very light and very stiff. McLaren was founded by Bruce McLaren, the New Zealand racing driver, who started his racing team in 1963.',
    facts: ['Launched in 2017', 'A 4.0-litre twin-turbo V8 making 720 PS', 'A one-piece carbon-fibre tub that includes the roof'],
    pill: 'The 720S is light and stiff at the same time, and that is why it is fast. Be light and stiff in your revision: short notes, firm deadlines.',
  },
  'lamborghini-revuelto': {
    tag: 'The first plug-in Lamborghini',
    story:
      'The Revuelto, revealed in 2023, is the first Lamborghini with a plug-in hybrid system. It keeps a 6.5-litre V12 and adds three electric motors, for a combined 1,015 PS. It replaced the Aventador, and it shows how even the most traditional supercar makers had to change to keep up with the times.',
    facts: ['Revealed in 2023', 'A 6.5-litre V12 plus three electric motors', 'About 1,015 PS combined'],
    pill: 'Even Lamborghini had to change how it builds its V12. If a method of studying isn’t working for you, change it this week rather than pushing harder.',
  },
  'abarth-595': {
    tag: 'The scorpion that stings',
    story:
      'Carlo Abarth founded his company in Bologna in 1949 and became famous for making small Fiats much faster. His badge is a scorpion, which most sources link to his star sign, Scorpio. The Abarth 595 is a tuned version of the Fiat 500, with more power, firmer suspension and a louder exhaust. It shows what can happen when someone refuses to leave a small car alone.',
    facts: ['Abarth was founded in Bologna in 1949', 'The scorpion is linked to Carlo Abarth’s star sign', 'The 595 is a tuned Fiat 500'],
    pill: 'Abarth took a small car and made it fierce. Take a small habit and make it fierce: do your first ten minutes without checking your phone.',
  },
  'acura-nsx': {
    tag: 'A supercar you could drive every day',
    story:
      'Honda launched the NSX in 1990 and sold it in North America as the Acura NSX. It was the first production car with an all-aluminium semi-monocoque body, which made it light. Formula 1 champion Ayrton Senna tested prototypes and gave Honda feedback that helped stiffen the chassis and refine the suspension. It was a supercar that was also easy and reliable to drive.',
    facts: ['Launched in 1990', 'The first production car with an all-aluminium semi-monocoque body', 'Ayrton Senna helped test and refine it'],
    pill: 'Honda listened to a world champion and made the car stiffer. Ask your best friend or a teacher for feedback on one answer, and fix just that.',
  },
  'alfa-romeo-giulia': {
    tag: 'The four-leaf clover',
    story:
      'Alfa Romeo’s Quadrifoglio, a four-leaf clover, goes back to 1923. Racing driver Ugo Sivocci painted a green four-leaf clover on his car before the Targa Florio, and he won. After his death later that year, the clover became a symbol of luck and speed for Alfa Romeo’s fastest cars. The Giulia Quadrifoglio of 2016 carried it into the modern era.',
    facts: ['Sivocci’s Targa Florio win with a painted clover was in 1923', 'The Quadrifoglio is the badge of Alfa’s fastest models', 'The Giulia Quadrifoglio arrived in 2016'],
    pill: 'Sivocci painted a clover on his car and won the race. Make a small ritual for your study start, like clearing your desk, and let it be your lucky clover.',
  },
  'alpine-a110': {
    tag: 'Three Alpines on the podium',
    story:
      'The original Alpine A110 was a light, rear-engined French sports car. In 1971 an A110 1600S driven by Ove Andersson won the Monte Carlo Rally, with Alpines taking first, second and third. It weighed only about 700 kg and had around 160 hp. The new A110 of 2017 revived the idea of a small, light, agile sports car.',
    facts: ['Won the 1971 Monte Carlo Rally, Alpines took the top three places', 'Weighed only about 700 kg', 'A new A110 arrived in 2017'],
    pill: 'The Alpine won by being light, not by being powerful. Carry less into your next hour: one topic, one book.',
  },
  'bentley-continental-gt': {
    tag: 'Five Le Mans wins in the 1920s',
    story:
      'Bentley won the Le Mans 24 Hours in 1924 and then four years in a row from 1927 to 1930, led by a group called the Bentley Boys. The company returned to win again in 2003. The Continental GT, launched that same year, brought Bentley to a new generation of buyers with a twin-turbo 6.0-litre W12 engine and everyday luxury.',
    facts: ['Le Mans wins in 1924 and 1927 to 1930', 'Won Le Mans again in 2003', 'The Continental GT launched in 2003 with a W12 engine'],
    pill: 'Bentley won four years in a row by being consistent, then came back decades later. If you’ve had a bad stretch, you can come back too: start with one block today.',
  },
  'caterham-seven': {
    tag: 'Simplify, then add lightness',
    story:
      'Colin Chapman of Lotus launched the Lotus Seven in 1957 on the idea of “simplify, then add lightness”: no extras, very little weight. In 1973 Caterham took over the car, and it has built the Seven ever since. The Seven is very simple, very light and very quick, and it feels more like a go-kart than a normal car.',
    facts: ['The Lotus Seven was launched in 1957', 'Caterham has built it since 1973', 'Chapman’s idea: simplify, then add lightness'],
    pill: 'The Seven is quick because it leaves out everything that isn’t needed. Leave out one distraction tonight, like a second tab or a song with words.',
  },
  'chrysler-300': {
    tag: 'A big car with a big engine',
    story:
      'The rear-wheel-drive Chrysler 300 appeared as a concept in 2003 and went on sale for the 2005 model year, with a 5.7-litre Hemi V8 making 340 hp. Its tall, boxy look made it stand out. A 2011 advertising campaign used the line “Imported from Detroit”, even though the first 300s were actually built in Brampton, Canada.',
    facts: ['Went on sale for the 2005 model year', 'A 5.7-litre Hemi V8 with 340 hp', 'The first cars were built in Brampton, Canada'],
    pill: 'The 300 got attention for being bold. Be bold in your study: do the hardest question first, while you still have energy.',
  },
  'dacia-duster': {
    tag: 'The cheap SUV that worked',
    story:
      'Dacia is a Romanian car brand, founded in 1966. Its Duster, launched in 2010, offers a simple, tough SUV at a low price, which made it popular in many countries. In India it has been sold as the Renault Duster since 2012. The Duster’s idea is to keep the parts that matter and leave out the expensive extras.',
    facts: ['Dacia was founded in 1966 in Romania', 'The Duster launched in 2010', 'Sold in India as the Renault Duster from 2012'],
    pill: 'The Duster keeps what matters and drops the rest. Do that with your plan: choose the three topics that give most marks and start there.',
  },
  'daihatsu-copen': {
    tag: 'A tiny convertible with a folding roof',
    story:
      'The Daihatsu Copen, launched in 2002, is a small two-seat convertible with a folding metal roof. It was built to fit Japan’s kei-car rules, which limit an engine to 660 cc and the car to under 3.4 metres in length. Kei cars get tax and parking advantages in Japan, and the Copen showed that a small car can still be fun.',
    facts: ['Launched in 2002', 'A folding metal roof', 'Built to fit Japan’s kei-car limits: 660 cc and under 3.4 m'],
    pill: 'The Copen is fun inside strict limits. Set a strict limit on your next block, like 25 minutes, and make the most of it.',
  },
  'hennessey-venom-f5': {
    tag: 'Named after a tornado',
    story:
      'The Venom F5 is named after the F5 tornado, the strongest on the Fujita scale. It is built by Hennessey in Sealy, Texas, and the company claims 1,817 hp and a top speed of 311 mph (about 500 km/h). Those figures are the maker’s own claims. Hennessey set out to build the fastest car America had ever made.',
    facts: ['Named after the strongest tornado rating, F5', 'Built in Sealy, Texas', 'The maker claims 1,817 hp and 311 mph'],
    pill: 'Hennessey named its car after the strongest storm there is and then built a car to match. Set a big goal for this week and write it down.',
  },
  'jensen-interceptor': {
    tag: 'The Interceptor and its clever sibling',
    story:
      'The Jensen Interceptor, launched in 1966 in West Bromwich, England, combined an Italian-styled body with a big American V8. A sibling, the Jensen FF, added two features that were rare in a road car: four-wheel drive and anti-lock brakes, using a system called Maxaret borrowed from aircraft. It is often described as the first non-off-road production car with both.',
    facts: ['Launched in 1966 in England', 'The FF version had four-wheel drive', 'It also had anti-lock brakes, borrowed from aircraft'],
    pill: 'Jensen borrowed an idea from aircraft to make a car safer. Borrow a method from another subject today: draw a diagram, like in physics, for your history notes.',
  },
  'ktm-x-bow': {
    tag: 'A motorcycle company builds a car',
    story:
      'KTM is an Austrian motorcycle maker, and in 2008 it surprised everyone by unveiling a car, the X-Bow, at the Geneva Motor Show. It has a carbon-fibre tub and a turbocharged Audi engine behind the seats, and the open-cockpit versions have no roof at all. It shows what a team that knows light, fast machines can do in a new field.',
    facts: ['Unveiled at the 2008 Geneva Motor Show', 'A carbon-fibre tub', 'A turbocharged Audi engine'],
    pill: 'KTM took what it knew from motorcycles and built a car. Take what you know from one subject and use it in another this week.',
  },
  'lexus-lc-500': {
    tag: 'A V8 for the last of its kind',
    story:
      'Lexus was founded in 1989 with one car, the LS 400, a luxury sedan that was famously quiet and well built. The LC 500 coupe, launched in 2017, shows how far the brand has come: a bold, low design and a 5.0-litre V8 that is not turbocharged. Many fans see it as one of the last great naturally aspirated V8 cars.',
    facts: ['Lexus was founded in 1989 with the LS 400', 'The LC 500 went on sale in 2017', 'A 5.0-litre V8 without turbochargers'],
    pill: 'Lexus started with one very good car and built a brand on it. Make one subject of yours really good first, and the rest becomes easier.',
  },
  'maserati-mc20': {
    tag: 'The number has a meaning',
    story:
      'MC20 stands for Maserati Corse 2020, a nod to the company’s racing history and the year of the car’s debut. It succeeded the MC12. Its engine, called Nettuno, is a 3.0-litre twin-turbo V6, and it was the first engine on a road car to use a Formula 1-style pre-chamber ignition system. Maserati designed and built it itself.',
    facts: ['MC20 = Maserati Corse 2020', 'Its Nettuno engine is a 3.0-litre twin-turbo V6', 'It uses a Formula 1-style pre-chamber ignition'],
    pill: 'Maserati took an idea from racing and put it in a road car. Take a trick from your best mock exam and use it in your next session.',
  },
  'morgan-plus-four': {
    tag: 'Made partly of wood',
    story:
      'Morgan has built cars in Malvern, England, since 1909, and it is still known for building them largely by hand. The body frame uses ash wood, a material that was common in early cars and that Morgan kept because it works. The Plus 4 name goes back to 1950. A Morgan is an old idea that has never stopped being made.',
    facts: ['Built in Malvern, England, since 1909', 'The frame uses ash wood', 'The Plus 4 name dates from 1950'],
    pill: 'Morgan still uses wood because it still works. Don’t drop an old method just because it’s old: if reading and rewriting your notes works, keep doing it.',
  },
  'plymouth-barracuda': {
    tag: 'Two weeks before the Mustang',
    story:
      'The Plymouth Barracuda went on sale in April 1964, about two weeks before the Ford Mustang, but the Mustang became the star and the Barracuda is remembered as the one that came a little before. The car grew into a muscle-car legend, and in 1970 the Hemi ’Cuda, with a huge 426 Hemi V8, became one of the most sought-after cars in the world.',
    facts: ['Went on sale in April 1964, before the Mustang', 'Grew into a muscle-car legend', 'The 1970 Hemi ’Cuda had a 426 Hemi V8'],
    pill: 'The Barracuda came first but the Mustang got the fame, and it still became a legend later. Don’t worry about being first: finish what you start.',
  },
  'pontiac-firebird': {
    tag: 'KITT and the Bandit',
    story:
      'The Pontiac Firebird launched in 1967. Its top Trans Am version became a screen star twice: in Smokey and the Bandit in 1977, which boosted sales, and as KITT, the talking car in the 1982 TV series Knight Rider, which used black 1982 Trans Ams. A car built for the road became a hero on the screen.',
    facts: ['The Firebird launched in 1967', 'A Trans Am starred in Smokey and the Bandit (1977)', 'A Trans Am played KITT in Knight Rider (1982)'],
    pill: 'The Trans Am became famous because people could see what it did. Make your study visible: tick off what you finished at the end of each block.',
  },
  'ram-1500-trx': {
    tag: 'A pickup that can jump dunes',
    story:
      'The Ram 1500 TRX, launched for 2021, is a full-size pickup built to fly over desert dunes. Its supercharged 6.2-litre Hemi V8 makes 702 hp, and it has long-travel suspension designed to handle big landings. It is a truck that was designed for speed, not just for hauling.',
    facts: ['Launched for the 2021 model year', 'A supercharged 6.2-litre Hemi V8 with 702 hp', 'Long-travel suspension for big jumps'],
    pill: 'The TRX can jump because its suspension is built to land. Plan the landing, too: after a hard session, take a proper break before the next one.',
  },
  'range-rover-sport': {
    tag: 'The car that made 4x4s posh',
    story:
      'The first Range Rover was launched on 17 June 1970 with a 3.5-litre Rover V8, permanent all-wheel drive and a comfortable interior, and Land Rover calls it the first luxury SUV. The Range Rover Sport arrived in 2005 as a sportier, lower sibling. Together they turned the idea of a car for farmers into a car for everyone.',
    facts: ['The first Range Rover launched in June 1970', 'It had permanent all-wheel drive', 'The Range Rover Sport arrived in 2005'],
    pill: 'The Range Rover made something tough comfortable. Make your study spot comfortable, too: good light, water, and nothing in the way.',
  },
  'rivian-r1t': {
    tag: 'An electric pickup from a start-up',
    story:
      'Rivian is an American start-up whose R1T became one of the first electric pickups to reach customers, with deliveries starting in 2021. It has four electric motors, one at each wheel, and it can even turn in place in a move called a tank turn. A start-up beat much bigger car companies to a new kind of truck.',
    facts: ['Deliveries began in 2021', 'Four electric motors, one at each wheel', 'It can do a “tank turn” on the spot'],
    pill: 'A start-up beat giants by focusing on one new idea. Pick one new idea for your studying this week, like active recall, and use it every day.',
  },
  'saab-900': {
    tag: 'The key between the seats',
    story:
      'Saab began as Svenska Aeroplan, a Swedish aircraft maker, and its cars kept an aircraft’s thinking. The Saab 900, introduced in 1978, put the ignition key on the floor between the front seats, a position Saab has said was a safety choice, since the key would not hit a driver’s knee in a crash. It also helped make turbocharging popular in everyday cars.',
    facts: ['The 900 was introduced in 1978', 'The ignition key sits between the seats', 'Saab began as an aircraft maker'],
    pill: 'Saab put the key somewhere strange because it thought about safety. Put your phone somewhere strange, like another room, and see how much you get done.',
  },
  'tvr-griffith': {
    tag: 'Named after its founder',
    story:
      'TVR was founded in 1947 by Trevor Wilkinson, who made his company’s name by dropping letters from his own name: TreVoR. The Griffith, launched in 1990, paired a light fibreglass body with a big Rover V8 and had no anti-lock brakes or traction control. TVR believed the driver should do the work, and the cars were famously wild.',
    facts: ['TVR was founded in 1947 by Trevor Wilkinson', 'A Rover V8 in a light fibreglass body', 'No ABS or traction control'],
    pill: 'TVR trusted the driver instead of the electronics. Trust yourself, too: close the answer key and try the problem first.',
  },
  'vector-w8': {
    tag: 'America’s wild supercar',
    story:
      'The Vector W8 was designed by Gerald Wiegert and built from 1989 to 1993. It looked like a fighter jet, with an aircraft-style cockpit and a twin-turbo V8 engine behind the seats. Only around twenty were ever made, and the company struggled, but the W8 is remembered as an ambitious American attempt at a supercar.',
    facts: ['Designed by Gerald Wiegert', 'Built from 1989 to 1993', 'Only around twenty were made'],
    pill: 'Vector aimed very high and only made a few cars, and people still remember it. Aim high for one exam question: it’s fine to go deep on a few.',
  },
  'zastava-750': {
    tag: 'The Fića',
    story:
      'The Zastava 750, nicknamed the Fića, was a small car built in Kragujevac, in what was then Yugoslavia. Zastava made it under licence from the Fiat 600 from 1955, and it put a whole country on wheels. Many people there remember their first car, or their family’s first car, as a Fića.',
    facts: ['Built in Kragujevac, Yugoslavia', 'Made under licence from the Fiat 600', 'Production began in the 1950s'],
    pill: 'The Fića put a whole country on wheels with a small engine. Small and steady gets you there: ten pages today is enough.',
  },
  'peugeot-208': {
    tag: 'From mills to motorways',
    story:
      'Peugeot’s steel business began in 1810, when the family turned a mill into a steel works. Its early products included tools, umbrella frames, coffee mills and bicycles, and it moved into cars later in the century. The lion on its badge dates back to the company’s time making saw blades. The 208, launched in 2012, is the small, stylish hatchback it sells today.',
    facts: ['Peugeot’s steel business began in 1810', 'It made coffee mills and bicycles before cars', 'The 208 launched in 2012'],
    pill: 'Peugeot started with a mill and changed with the times. If one way of studying isn’t working, switch to another for a week: notes, flashcards or past papers.',
  },
  'opel-corsa': {
    tag: 'From sewing machines to cars',
    story:
      'Opel began making sewing machines in the 1860s in Rüsselsheim, Germany, then moved on to bicycles and eventually cars. The Corsa, launched in 1982, became its small, practical hatchback for millions of drivers. Opel shows how a company can start in one industry and end up in another.',
    facts: ['Opel began with sewing machines in the 1860s', 'It later made bicycles and cars', 'The Corsa launched in 1982'],
    pill: 'Opel started with sewing machines and ended up with cars. Skills carry over: the habit you build in one subject helps in all the others.',
  },
  'vauxhall-astra': {
    tag: 'A griffin on the bonnet',
    story:
      'Vauxhall began in 1857 as Vauxhall Iron Works in London, making marine engines. Its griffin badge comes from the arms of Falkes de Breauté, a medieval knight whose manor, Fulk’s Hall, gave the area the name Vauxhall. The Astra name has been used since 1980 on the company’s compact family hatchback, one of Britain’s best-sellers.',
    facts: ['Vauxhall began in 1857 in London', 'The griffin comes from Falkes de Breauté’s arms', 'The Astra name has been used since 1980'],
    pill: 'Vauxhall started with ship engines and ended up with the Astra. Where you start doesn’t decide where you finish: begin today’s block anyway.',
  },
  'cadillac-escalade': {
    tag: 'The brand that ended the hand crank',
    story:
      'Henry Leland founded Cadillac in 1902. In 1912 it introduced the electric self-starter, developed with engineer Charles Kettering, which ended the dangerous job of cranking an engine by hand. Leland pushed for it after a friend was hurt by a crank. The 1912 Model 30 won the Dewar Trophy for it. The Escalade of 1999 carries on the name.',
    facts: ['Cadillac was founded in 1902 by Henry Leland', 'The electric starter arrived in 1912', 'The Model 30 won the Dewar Trophy for it'],
    pill: 'Cadillac fixed a real danger because one person insisted on a better way. If something about your study set-up bugs you, like a noisy desk, fix it today.',
  },
  'gmc-hummer-ev': {
    tag: 'The crab-walking truck',
    story:
      'The GMC Hummer EV, revealed in 2020 and on sale from 2021, brought back the Hummer name as an electric pickup, with up to about 1,000 hp in its top version. The Hummer name began with the Humvee, the military vehicle. A feature called CrabWalk lets all four wheels steer in the same direction, so the truck can move diagonally.',
    facts: ['Revealed in 2020, on sale from 2021', 'Up to about 1,000 hp in its top version', 'CrabWalk lets all four wheels steer in the same direction'],
    pill: 'The Hummer EV moves sideways because all four wheels turn the same way. Look at a problem from a different angle: try solving it backwards.',
  },
  'spyker-c8': {
    tag: 'For the tenacious, no road is impassable',
    story:
      'Spyker is a Dutch company founded in 1898 by the Spijker brothers, who built carriages before cars. It has an aircraft heritage too, which is why its badge shows a propeller. Its motto in Latin is “Nulla tenaci invia est via”: for the tenacious, no road is impassable. The C8, launched in 2000, is a hand-built supercar that lives up to the old, bold spirit.',
    facts: ['Spyker was founded in 1898 in the Netherlands', 'Its badge shows a propeller', 'Motto: for the tenacious, no road is impassable'],
    pill: 'The motto says no road is impassable for the tenacious. Take the hard chapter in small bites today: one page at a time.',
  },
  'iso-grifo': {
    tag: 'From refrigerators to a V8 coupe',
    story:
      'The Italian company Iso began as Isothermos, making refrigeration equipment before the Second World War. Its Isetta bubble car was licensed to BMW, and the money helped fund the company’s later cars. The Iso Grifo of the 1960s was styled at Bertone with Giorgetto Giugiaro and powered by an American Corvette V8, a mix of Italian beauty and American muscle.',
    facts: ['Iso began by making refrigerators', 'Its Isetta bubble car was licensed to BMW', 'The Grifo used an American Corvette V8'],
    pill: 'Iso built refrigerators, then bubble cars, then a supercar. You can grow into something new: let this semester be the start of one.',
  },
  'maruti-brezza': {
    tag: 'The compact SUV that dropped its first name',
    story:
      'Maruti launched the Brezza on 8 March 2016 as the Vitara Brezza, a compact SUV with a 1.3-litre diesel engine. Autocar India calls it Maruti’s first compact SUV, and it quickly became a favourite on crowded Indian roads. When the second generation arrived in June 2022, Maruti dropped Vitara and called it simply the Brezza, saying the name could stand on its own.',
    facts: ['Launched on 8 March 2016 as the Vitara Brezza', 'The first version had only a 1.3-litre diesel engine', 'The Vitara part of the name was dropped in 2022'],
    pill: 'The Brezza grew popular enough to drop its borrowed name. Earn your own name in one subject: pick the one you avoid and give it this next hour.',
  },
  'bmw-x1': {
    tag: 'The small SUV that went front-wheel drive',
    story:
      'The first BMW X1 arrived in 2009 as the smallest SUV in the range, a compact car with a raised seat and a higher ride. BMW calls its SUVs Sports Activity Vehicles. With the second generation in 2015 it changed in a big way: it moved to a front-wheel-drive-based platform, which gave more space inside for people and luggage in the same size of car.',
    facts: ['The first X1 launched in 2009', 'BMW calls its SUVs Sports Activity Vehicles', 'The 2015 generation moved to a front-wheel-drive-based platform'],
    pill: 'BMW rebuilt the X1’s layout to fit more in the same size. Rearrange your notes today so the same pages hold more: cut each topic down to one clean page.',
  },
  'bmw-x2': {
    tag: 'The coupe-style SUV with a badge on its side',
    story:
      'BMW showed the X2 as a concept at the 2016 Paris Motor Show, then put it on sale in 2018. It takes the X1’s basic ingredients and gives them a sportier, lower look. The most noticeable detail is the BMW roundel on each rear pillar, which BMW described on the concept as a sporty coupe cue from its own history.',
    facts: ['Shown as a concept in Paris in 2016', 'On sale from 2018', 'Has a BMW roundel on each rear pillar'],
    pill: 'The X2 takes the same ingredients as the X1 and makes them look new. Pick one topic you think you know and explain it in a different way today, in a drawing.',
  },
  'audi-a4': {
    tag: 'The A4 replaced a legend with a new name',
    story:
      'In 1994 Audi introduced the A4 to replace the Audi 80, a car sold for more than twenty years. The new name began a naming system in which A means a saloon and the number shows the size of the car. The A4 became one of Audi’s best-known models and could be had with quattro all-wheel drive, a system that helped make the brand famous.',
    facts: ['Introduced in 1994 as the replacement for the Audi 80', 'Audi’s motto is Vorsprung durch Technik: advantage through technology', 'Available with quattro all-wheel drive'],
    pill: 'Audi’s motto means advantage through technology. Improve your technique today: after each page, close the book and write what you remember.',
  },
  'audi-q3': {
    tag: 'The Q3 that was built at another brand’s factory',
    story:
      'Audi launched the first Q3 in 2011 as its smallest SUV. Though it is an Audi, the first generation was built at the Martorell plant in Spain, which is better known for SEAT cars. The Q3 sat below the Q5 and Q7 and let more buyers into the Audi SUV family. A second generation followed in 2018.',
    facts: ['Launched in 2011', 'The first generation was built in Martorell, Spain', 'A second generation arrived in 2018'],
    pill: 'The Q3 was an Audi built in a SEAT factory, and nobody minded. Study somewhere new today, a library or another room, and see if it helps you focus.',
  },
  'bmw-x3': {
    tag: 'The one built by a contract maker',
    story:
      'BMW launched the X3 in 2003 as a smaller companion to the X5. The first generation was not built in a BMW plant at all: the Austrian company Magna Steyr made it in Graz. From the second generation BMW built it in Spartanburg in the United States. It is one of BMW’s best-selling models and is still on sale.',
    facts: ['Launched in 2003', 'The first generation was built by Magna Steyr in Graz, Austria', 'Later generations are built in Spartanburg, USA'],
    pill: 'BMW trusted a partner for the first X3, and it worked. Ask a friend who is good at your hardest subject for ten minutes of help today.',
  },
  'ferrari-f8': {
    tag: 'A tribute to the engine itself',
    story:
      'Ferrari revealed the F8 Tributo at the Geneva Motor Show in 2019 as the replacement for the 488 GTB. The word Tributo is a tribute to Ferrari’s V8 engine. Its 3.9-litre twin-turbo V8 makes 720 PS (metric horsepower), about 710 in the usual units, and the same engine family won International Engine of the Year several years running.',
    facts: ['Revealed at the Geneva Motor Show in 2019', 'Its 3.9-litre twin-turbo V8 makes about 710 hp', 'Ferrari says it reaches 100 km/h in 2.9 seconds'],
    pill: 'Ferrari named the F8 in honour of the thing that made it great. Name the one habit that carries your studying and do it first today.',
  },
  'mercedes-amg-one': {
    tag: 'A Formula 1 engine with number plates',
    story:
      'Mercedes-AMG showed the Project One in 2017, with a plan to put the engine of its Formula 1 car into a road car. The AMG One has a 1.6-litre turbocharged V6 hybrid based on the F1 power unit, with more than 1,000 horsepower in total. Mercedes planned to build 275 of them, all sold before they were made.',
    facts: ['Shown as the Project One in 2017', 'A 1.6-litre turbo V6 hybrid based on its F1 engine', 'Limited to 275 cars'],
    pill: 'The AMG One took years to move from a racing idea to a road car. Make a plan today for the topic that feels too big: write five steps and do the first.',
  },
  'ariel-atom': {
    tag: 'The car without a body',
    story:
      'The Ariel Atom started as a student project: Niki Smart designed it at Coventry University in 1996, and Ariel began building it in 2000. It has no roof, no doors and no body panels, just an exposed steel frame with the engine and seats right out in the open. That makes it very light, and very fast for its size.',
    facts: ['Began as a university project in 1996', 'Production began in 2000', 'It has an exposed frame and no doors or roof'],
    pill: 'The Atom is quick because it carries nothing extra. Strip your next hour down: phone out of reach, one subject, nothing extra open.',
  },
  'buick-regal': {
    tag: 'From grandma’s sedan to the Darth Vader car',
    story:
      'Buick has used the Regal name since 1973. The most famous Regal was the Grand National of the 1980s, painted black and powered by a turbocharged V6. By 1987 it was quick enough to take on many sports cars of the time, and fans nicknamed it the Darth Vader car. Buick itself was founded in 1903 and was the first brand of General Motors.',
    facts: ['The Regal name dates from 1973', 'The 1980s Grand National had a turbocharged V6', 'Buick was founded in 1903 and was GM’s first brand'],
    pill: 'A car known as a comfortable sedan turned out to be fast. You may be better at a subject than you think: do ten questions in it and check.',
  },
  'byd-seal': {
    tag: 'A battery maker turned car giant',
    story:
      'BYD began in 1995 making rechargeable batteries, and the company says its name means Build Your Dreams. The Seal electric sedan launched in China in 2022 and uses BYD’s own Blade battery, built into the structure of the car. It went on sale in India in 2024 and is one of the models that showed how fast Chinese carmakers had grown.',
    facts: ['BYD began in 1995 as a battery maker', 'Launched in China in 2022', 'On sale in India from 2024'],
    pill: 'BYD started with batteries and ended up making cars. Master one small skill today, like one type of problem, and let it carry the rest.',
  },
  'cupra-formentor': {
    tag: 'A brand named after a racing cup',
    story:
      'Cupra began as a sporty version of SEAT, and its name comes from Cup Racing. It became its own brand in 2018, and the Formentor was the first car made only for Cupra. It is named after Cap de Formentor, a famous cape on the Spanish island of Mallorca. The Formentor went on sale in 2020 as a coupe-styled crossover.',
    facts: ['Cupra became its own brand in 2018', 'The Formentor was the first car made only for Cupra', 'Named after Cap de Formentor in Mallorca'],
    pill: 'Cupra grew from a trim level into a brand of its own. Turn one small habit into a daily one: the same 25 minutes at the same time.',
  },
  'eagle-talon': {
    tag: 'Three badges, one car',
    story:
      'The Eagle Talon was built from 1990 to 1998 at Diamond-Star Motors in Normal, Illinois, a joint factory of Chrysler and Mitsubishi. The same car was also sold as the Mitsubishi Eclipse and the Plymouth Laser. The sportiest Talon, the TSi AWD, had a turbocharged 2.0-litre engine and all-wheel drive. Chrysler retired the Eagle brand in 1998.',
    facts: ['Built from 1990 to 1998 in Normal, Illinois', 'Sold as the Eclipse and Laser by other brands', 'The TSi AWD had a turbo engine and all-wheel drive'],
    pill: 'One car wore three badges and was the same underneath. Don’t compare yourself to others today: the same hour of focus counts the same for everyone.',
  },
  'fisker-ocean': {
    tag: 'The designer’s electric SUV',
    story:
      'The Fisker Ocean comes from Henrik Fisker, the designer behind the Aston Martin DB9 and the BMW Z8. The electric SUV was built for Fisker by Magna Steyr in Graz, Austria. Its best-known feature is California Mode, which lowers every window, including the rear glass, at the touch of a button. Fisker’s company later ran into trouble, so Oceans are rare.',
    facts: ['Designed under Henrik Fisker, who also designed the Aston Martin DB9', 'Built by Magna Steyr in Graz, Austria', 'California Mode lowers all the windows at once'],
    pill: 'Fisker is known for design first and the rest second. Design your hour before you start: write the one thing you will finish.',
  },
  'force-gurkha': {
    tag: 'The Indian off-roader with a Mercedes heart',
    story:
      'Force Motors, based in Pune, builds the Gurkha, a tough off-road vehicle with a 2.6-litre diesel engine from the Mercedes-Benz family. The company has made Mercedes engines in India since the 1970s. The Gurkha is used by the Indian Army as a light strike vehicle, and in 2025 Force announced an order of nearly 3,000 for the Indian defence forces.',
    facts: ['Built by Force Motors in Pune', 'Uses a 2.6-litre diesel from the Mercedes-Benz family', 'Used by the Indian Army as a light strike vehicle'],
    pill: 'The Gurkha is built to keep going where roads end. Study the chapter you find rough today: ten slow minutes beat none.',
  },
  'genesis-g80': {
    tag: 'A new brand with an old idea',
    story:
      'Hyundai launched a Genesis sedan in 2008, then announced in 2015 that Genesis would become a luxury brand of its own. The G80 is that sedan with a new name, introduced in 2016 under the new brand. The second generation, from 2020, has a design built around two thin lines of light at the front and back. The word Genesis means a beginning.',
    facts: ['Hyundai started the Genesis sedan in 2008', 'Genesis became its own brand in 2015', 'The second-generation G80 arrived in 2020'],
    pill: 'Genesis means beginning, and a whole brand grew from one car. Begin today’s hardest task with just two minutes and see what follows.',
  },
  'great-wall-tank-300': {
    tag: 'The boxy off-roader with a tank turn',
    story:
      'The Tank 300 went on sale in China in December 2020, and Great Wall Motors made Tank an off-road brand of its own in 2021, with the 300 as its first car. It has a ladder frame, locking differentials, low-range gears and a tank turn mode that can spin the car around almost on the spot. Its boxy shape is part of the charm.',
    facts: ['On sale in China from December 2020', 'Has a ladder frame and locking differentials', 'Has a tank turn mode for spinning in place'],
    pill: 'The Tank 300 can turn on the spot when the way is blocked. If a topic stops you, switch to a different one for twenty minutes, then come back.',
  },
  'infiniti-q50': {
    tag: 'A car that steers with wires',
    story:
      'Infiniti was launched by Nissan in 1989 as its luxury brand. In 2013 it introduced the Q50, which brought in the Q naming for its sedans. A feature called Direct Adaptive Steering, offered from 2014, connects the steering wheel to the front wheels electronically instead of only by a mechanical shaft. A backup mechanical link remains for safety.',
    facts: ['Infiniti started in 1989 as Nissan’s luxury brand', 'The Q50 launched in 2013', 'Direct Adaptive Steering connects wheel and tyres electronically'],
    pill: 'The Q50 kept a backup link even with the clever system. Back up your work today: save your notes in two places.',
  },
  'isuzu-d-max': {
    tag: 'A name meaning fifty bells',
    story:
      'Isuzu takes its name from the Isuzu River, which flows past the Ise Shrine in Japan, and the word can be translated as fifty bells. The company chose it in the 1930s. The D-Max pickup launched in 2002 and is built in Thailand, where pickups are a part of everyday life for farmers, builders and families alike.',
    facts: ['Named after the Isuzu River near the Ise Shrine', 'Isuzu can be translated as fifty bells', 'The D-Max launched in 2002'],
    pill: 'The D-Max is made to haul a load every day. Be the person who shows up daily: the same short block at the same time beats a long one now and then.',
  },
  'karma-revero': {
    tag: 'The car that came back from the dead',
    story:
      'Karma Automotive in California was formed in 2014 when the Chinese company Wanxiang bought the assets of Fisker Automotive, which had gone bankrupt. Its Revero is the updated version of the Fisker Karma. It is an extended-range electric car: it runs on its battery, and a petrol engine acts only as a generator to recharge it when needed.',
    facts: ['Karma Automotive was formed in 2014 from Fisker’s assets', 'The Revero is an updated Fisker Karma', 'A petrol engine works as a generator for the battery'],
    pill: 'Karma rebuilt something that had collapsed. A bad result is not the end: redo the questions you got wrong today.',
  },
  'lincoln-navigator': {
    tag: 'Named after a president',
    story:
      'Henry Leland, who founded Lincoln in 1917, named it after Abraham Lincoln, the first president he voted for. The Navigator arrived in 1997 as a 1998 model and was Lincoln’s first SUV, built on the same base as the Ford Expedition. It added a luxury touch to a big truck and started a trend in large, comfortable SUVs.',
    facts: ['Lincoln was founded by Henry Leland in 1917', 'Named after Abraham Lincoln', 'The Navigator was Lincoln’s first SUV'],
    pill: 'Leland named his company after a man he admired. Write down one person whose way of working you admire and borrow one of their habits today.',
  },
  'lucid-air': {
    tag: 'The range record from a young company',
    story:
      'Lucid’s Air electric sedan was rated by the US EPA at 520 miles of range in 2021, the longest of any electric car at the time. That figure was for the Dream Edition Range on 19-inch wheels. The Dream Edition Performance trim makes 1,111 horsepower. Production began in late 2021, building cars from a company that was still new.',
    facts: ['EPA-rated at 520 miles for the Dream Edition Range in 2021', 'The Dream Edition Performance makes 1,111 hp', 'Production began in late 2021'],
    pill: 'Lucid reached a record by squeezing out more from every part. Go for efficiency today: stop at the first sign you are scrolling and return.',
  },
  'mg-hector': {
    tag: 'The British badge that began in Oxford',
    story:
      'MG stands for Morris Garages, a name from 1924 in Oxford, England. MG is now owned by the Chinese company SAIC. In June 2019 it launched the Hector, its first car in India, built at a factory in Halol, Gujarat. MG called it India’s first internet car, because the large screen could connect online for maps and other services.',
    facts: ['MG began in 1924 in Oxford', 'The Hector launched in India in June 2019', 'MG called it India’s first internet car'],
    pill: 'MG started small in Oxford and grew in a new country. Start a topic you have never opened today: read the first page only.',
  },
  'nio-et7': {
    tag: 'A battery you swap in minutes',
    story:
      'NIO is a Chinese electric car company founded in 2014. It revealed the ET7 sedan in January 2021 and began deliveries in March 2022. NIO’s unusual idea is battery swapping: at its stations, a car’s empty battery is replaced by a full one in a few minutes, about three by NIO’s own account, instead of waiting for it to charge.',
    facts: ['NIO was founded in 2014', 'The ET7 was revealed in January 2021', 'Battery swapping takes about three minutes, says NIO'],
    pill: 'NIO saved time by swapping instead of waiting. When you are tired, take a short break and come back fresh, rather than pushing through a poor hour.',
  },
  'noble-m600': {
    tag: 'Seven hundred horsepower of plain driving',
    story:
      'Noble, based in Barwell in Leicestershire, unveiled the M600 at the Goodwood Revival in September 2009. Its 4.4-litre twin-turbo V8 comes from an engine Yamaha developed for Volvo, and the driver can choose 450, 550 or 650 horsepower. The M600 is built for people who want to feel the car and keeps its driver aids simple.',
    facts: ['Unveiled at the Goodwood Revival in 2009', 'A twin-turbo 4.4-litre V8 from Yamaha', 'The driver can choose 450, 550 or 650 hp'],
    pill: 'The M600 lets the driver choose how much power to use. Choose your pace today: pick how many hours you will study and stick to it.',
  },
  'polestar-2': {
    tag: 'From racing team to electric brand',
    story:
      'Polestar began as a Swedish racing team and later became Volvo’s performance partner before turning into a brand of electric cars. The Polestar 2, revealed in 2019, was its first fully electric car. It was also the first car to have Google’s Android Automotive system built in, with Google Maps and Google Assistant running right on its screen.',
    facts: ['Polestar began as a Swedish racing team', 'The Polestar 2 was revealed in 2019', 'It was the first car with Android Automotive built in'],
    pill: 'Polestar changed from a racing team into a car brand. Use what you already know in a new way: turn today’s notes into questions to test yourself.',
  },
  'qoros-3': {
    tag: 'The Chinese sedan that aced the crash test',
    story:
      'Qoros was started in 2007 as a joint venture between Chery and Israel Corporation. Its first car, the Qoros 3 sedan, was tested by Euro NCAP in 2013 and became the first car developed in China to earn five stars. Its overall score of 88 per cent was the highest of any car Euro NCAP tested that year.',
    facts: ['Qoros began in 2007 as a joint venture of Chery and Israel Corporation', 'The first China-developed car to earn five Euro NCAP stars', 'Scored 88 per cent, the best of 2013'],
    pill: 'The Qoros 3 earned its stars by passing a hard test. Test yourself today: do a past paper question under time and mark it honestly.',
  },
  'seat-leon': {
    tag: 'The hatchback named after a Spanish city',
    story:
      'SEAT is a Spanish brand founded in 1950, and it names many of its cars after Spanish cities. The Leon, launched in 1999, is named after León. In 2014 the Leon Cupra 280 took the Nürburgring record for the fastest front-wheel-drive car, with a lap just under 7 minutes 59 seconds. The record was beaten soon after, but the Leon is still a hot-hatch favourite.',
    facts: ['SEAT was founded in 1950', 'The Leon launched in 1999 and is named after the city of León', 'The Leon Cupra 280 took the Nürburgring front-wheel-drive record in 2014'],
    pill: 'The Leon held its record only briefly, and it still counts. A short win still counts: finish one small task today and tick it off.',
  },
  'ssangyong-rexton': {
    tag: 'Twin dragons and a royal name',
    story:
      'SsangYong means twin dragons in Korean. The Rexton launched in 2001 as the company’s big SUV, and its name starts with Rex, the Latin word for king. Its diesel engines were licensed from Mercedes-Benz, and from 2004 some versions came with a Mercedes five-speed automatic gearbox. It was built for tough roads and towing.',
    facts: ['SsangYong means twin dragons in Korean', 'The Rexton launched in 2001', 'Its early diesels were licensed from Mercedes-Benz'],
    pill: 'The Rexton borrowed Mercedes engineering and made it its own. Learn from a good textbook solution, then close it and redo the problem yourself.',
  },
  'ssc-tuatara': {
    tag: 'The record that was corrected',
    story:
      'SSC’s Tuatara, named after a New Zealand reptile, announced about 316 mph in October 2020. Viewers found problems in the videos, and SSC admitted its data was wrong. In January 2021 it ran again at the Kennedy Space Center and reported an average of 282.9 mph over two directions, a figure it said was independently certified.',
    facts: ['SSC first announced about 316 mph in 2020', 'SSC admitted problems with the data', 'It reran in January 2021 and averaged 282.9 mph'],
    pill: 'SSC owned up to a mistake and ran the test again. Check your own work today: redo the three answers you are least sure about.',
  },
  'uaz-hunter': {
    tag: 'The Soviet jeep that kept going',
    story:
      'The UAZ-469 was designed in the Soviet Union to replace an older army jeep, and UAZ’s plant in Ulyanovsk, founded in 1941, began building it in 1972. For years it served mainly in the military, and civilians could not buy it until the late 1980s. The Hunter is a modernised 469, and the same basic car stayed in production for decades.',
    facts: ['The UAZ plant in Ulyanovsk was founded in 1941', 'The UAZ-469 entered production in 1972', 'The Hunter is a modernised 469'],
    pill: 'The UAZ stayed in production for decades by being simple and strong. Don’t chase fancy methods today: re-read your notes and do practice questions.',
  },
  'ultima-gtr': {
    tag: 'The kit car that outbraked a Ferrari',
    story:
      'Ultima Sports in Hinckley, Leicestershire, sells the GTR as a car for owners to build themselves. In 2006 a GTR driven by company director Richard Marlow went from 0 to 100 mph and back to a stop in 9.4 seconds. Ultima says that beat the Ferrari Enzo’s 10.9 seconds, and its own car did it again and again over the years.',
    facts: ['Sold as a car to build yourself', 'In 2006 it went 0–100–0 mph in 9.4 seconds', 'Ultima says the Ferrari Enzo took 10.9 seconds'],
    pill: 'The Ultima shows that a car built by hand can beat a factory icon. Build your own summary sheet today, from memory, instead of copying one.',
  },
  'vinfast-vf-8': {
    tag: 'A car company built in under two years',
    story:
      'VinFast is a Vietnamese car brand founded in 2017 by Vingroup. Its factory on Cat Hai island near Hai Phong was built in 21 months, the company says, and its first cars were delivered in 2019. The VF 8 electric SUV arrived in 2022 and was one of the cars that carried VinFast to the United States.',
    facts: ['Founded in 2017 by Vingroup', 'The factory was built in 21 months, the company says', 'The VF 8 electric SUV arrived in 2022'],
    pill: 'VinFast moved fast by starting before it felt ready. Start today’s session now, and fix the plan as you go.',
  },
  'wiesmann-gt-mf5': {
    tag: 'The gecko with a BMW V10',
    story:
      'Wiesmann was founded in 1988 in Dülmen, Germany, by the brothers Martin and Friedhelm Wiesmann, and its badge is a gecko. The GT MF5 was a hand-built coupe powered by the V10 engine from the BMW M5. Cars were assembled by hand in a small workshop in Dülmen, a few at a time.',
    facts: ['Founded in 1988 in Dülmen, Germany', 'The badge is a gecko', 'The GT MF5 used the V10 from the BMW M5'],
    pill: 'Wiesmann built each car by hand, slowly and carefully. Do one assignment slowly today and check every step.',
  },
  'xiaomi-su7': {
    tag: 'A phone company builds a car',
    story:
      'Xiaomi, famous for phones, announced in 2021 that it would build electric cars. The SU7 launched on 28 March 2024, priced from about 215,900 yuan, and Xiaomi said it received 88,898 firm orders in the first 24 hours. Some of those orders could be refunded within seven days, which Xiaomi counted in its figure.',
    facts: ['Xiaomi announced its car plans in 2021', 'Launched on 28 March 2024', 'Xiaomi reported 88,898 firm orders in 24 hours'],
    pill: 'Xiaomi moved from phones to cars and learned a new field. Pick a topic you think is not for you and give it one honest hour.',
  },
  'xpeng-p7': {
    tag: 'The smart sedan that went public',
    story:
      'XPeng is a Chinese electric car company founded in 2014. It showed the P7 sedan in 2019 and began deliveries in June 2020, with a driver-assistance system called XPILOT. In August 2020 XPeng listed its shares on the New York Stock Exchange, and the P7 helped it grow quickly from a young start-up.',
    facts: ['XPeng was founded in 2014', 'P7 deliveries began in June 2020', 'XPeng listed on the New York Stock Exchange in August 2020'],
    pill: 'XPeng grew from a start-up to a listed company in six years. Plan a small step forward today: one chapter, one day.',
  },
  'yangwang-u9': {
    tag: 'The electric supercar that can jump',
    story:
      'Yangwang is a luxury brand of BYD, and the U9 is its electric supercar. It launched in China on 25 February 2024 priced at 1.68 million yuan, with four motors making about 1,300 horsepower, BYD says. Its DiSus-X suspension is unusual: it can lift each wheel by itself, and BYD has shown the car jumping in place.',
    facts: ['Launched in China on 25 February 2024', 'Four electric motors make about 1,300 hp, BYD says', 'BYD has shown it jumping in place on its suspension'],
    pill: 'The U9 can control every wheel on its own. Treat each subject on its own today: give each its own short, focused block.',
  },
  'zeekr-001': {
    tag: 'The electric shooting brake',
    story:
      'Zeekr is the electric brand of Geely. The brand and its first car, the 001, were unveiled in April 2021, and deliveries began that October. The 001 is a shooting brake, a sleek estate with a sloping roof. In 2023 a quad-motor 001 FR arrived with about 1,250 horsepower, one of the most powerful cars its size.',
    facts: ['The brand and the 001 were unveiled in April 2021', 'Deliveries began in October 2021', 'The 2023 001 FR makes about 1,250 hp'],
    pill: 'Zeekr went from first car to a fast one in two years. Look at how far you have come since last week, and add one more step.',
  },
  'zenvo-tsr-s': {
    tag: 'A Danish hypercar with a clever wing',
    story:
      'Zenvo is a small Danish company in Præstø that builds hypercars by hand. The TSR-S has a 5.8-litre V8 with two superchargers, making 1,177 horsepower in its top setting, and three power levels let the driver choose a gentler 700 horsepower instead. It was shown at the Geneva Motor Show and was priced at around 1.45 million euros.',
    facts: ['Built by hand in Præstø, Denmark', 'A 5.8-litre twin-supercharged V8 with 1,177 hp at its highest setting', 'Three power levels, from 700 hp up'],
    pill: 'The TSR-S lets the driver choose gentler or fiercer. Choose the level for your hour today: if you are tired, do a lighter task, but still do one.',
  },
};
