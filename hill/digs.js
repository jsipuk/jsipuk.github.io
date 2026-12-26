/* digs.js — a year of daily digs. Made by test/digs.js; don't edit by hand.
   Each day: what sort of thing | where | year | the answer's place among the six words | then four layers, today's first.
   A layer: year, whose ground, the name (4 marks letters left from the word; 0 to 3, a people's own), how it's said. */
(function (G) {
'use strict';
G.Digs = { start: '2026-12-23', isle: '92', island: "Vammo", people: ["Röknic","Stemokian","Hoorgic","Sangish"],
kinds: {"animal":"an animal","bird":"a bird","sea":"something from the sea","food":"something to eat","sweet":"something sweet","drink":"a drink","fruit":"a fruit","veg":"a vegetable","flower":"a flower","city":"a city","country":"a country","town":"a place in Britain","job":"a job","wear":"something you wear","music":"a musical instrument","sport":"a sport","kitchen":"something in the kitchen","house":"something in the house","tool":"something from the shed","ride":"something to travel in","bug":"a creepy-crawly","xmas":"something Christmassy","toy":"a toy or a game","myth":"something out of a story","sky":"something up in the sky"},
days: `
toy|29232|500|5 Hopscotch Conkers Boomerang Chess Backgammon Monopoly|1897,2,4Moomfer,m'uːmfə|1366,2,4Mommefer,m'oməfə|1171,2,4Mompy,m'ompi|500,0,4Monnopoli,m'onopoli
xmas|23175|300|4 Bethlehem Cracker Frankincense Reindeer Stocking Chestnut|1897,2,4Sait1rer,s'eːtrə|1204,2,4Saddin1cra,s'adiŋkra|849,1,4Statin1krera,st'atiŋkrera|300,0,4Stokking,st'okiŋg
xmas|60660|200|3 Reindeer Mistletoe Pantomime Gingerbread Bethlehem Nutcracker|1909,3,4Seen1er,s'iːnər|1708,3,4Sin1loll,s'inlol|767,1,4Žimprit,ʒ'imprit|200,0,4Gingerpriit,g'iŋgerpriːt
bird|60660|200|2 Cormorant Parrot Swallow Flamingo Partridge Sparrow|1909,3,4Tarew,t'aːrəw|1752,3,4Tarraw,t'araw|984,1,4Šalaj,ʃ'alaj|200,0,4Svallau,sw'alaw
veg|58311|500|3 Onion Cauliflower Beetroot Aubergine Carrot Asparagus|1579,2,4Obnow,'obnoː|1350,2,4Obganow,'obganoː|936,1,4Obgajn,'obgajn|500,0,4Oopergain,'oːpergajn
house|58311|300|5 Lampshade Bannister Letterbox Staircase Candlestick Mattress|1843,3,4Mets2eg,m'etseg|1639,3,4Mats2eegheg,m'atsiːxeg|1398,2,4Matress 2Heegheg,m'atrəs h'iːxəg|300,0,4Matres,m'atres
myth|33667|100|2 Goldilocks Cinderella Banshee Vampire Leprechaun Pinocchio|1366,2,4Pad1rer,p'adrə|1201,2,4Passi1cra,p'asikra|781,1,4Pasi 1Krera,p'asi kr'era|145,0,4Pansii,p'ansiː
wear|33667|400|0 Corset Tracksuit Dungarees Bonnet Garters Slippers|1897,2,4Groos1er,gr'uːsə|1366,2,4Grossed1eerer,gr'osədiːrə|1124,1,4Groset1rera,gr'osetrera|400,0,4Korset,k'orset
city|33667|300|2 Helsinki Marrakesh Toronto Jakarta Amsterdam Tokyo|1366,2,4Tsors1er,ts'orsə|1227,2,4Torrot1y,t'oroti|883,1,4Toronto1zervi,t'orontozərvi|300,0,4Torronto,t'oronto
music|13281|400|0 Didgeridoo Glockenspiel Accordion Trumpet Tambourine Harmonica|1897,2,4Tsyg1le,ts'ajgəl|1263,2,4Tigg1oll,t'igol|844,1,4Tidjo 1Slol,t'idjo sl'ol|400,0,4Tidgerituu,t'idgerituː
tool|13281|300|2 Hammer Lawnmower Padlock Hacksaw Toolbox Paintbrush|1897,2,4Hailegh,h'eːləx|1366,2,4Hallegh,h'aləx|1175,2,4Tallock,t'alok|300,0,4Patlok,p'atlok
country|67393|200|5 Guatemala Scotland Denmark Colombia Madagascar Germany|1897,2,4Groomer,gr'uːmə|1366,2,4Grommer,gr'omə|730,1,4Gormi,g'ormi|200,0,4Germani,g'ermani
fruit|54553|300|3 Banana Clementine Kumquat Nectarine Tangerine Blackcurrant|1851,3,4Knuktewn,kn'uktəwn|1712,3,4Nuktawn,n'uktawn|753,1,4Nuktarajn,n'uktarajn|300,0,4Nektarain,n'ektarajn
town|54631|100|1 Manchester Swansea Edinburgh Glasgow Aberdeen Birmingham|1897,2,4Saide2heg,s'eːdəhəg|1392,2,4Sadder 2Heegheg,s'adə h'iːxəg|1309,2,4Sassy,s'asi|100,0,4Svansii,sw'ansiː
veg|60660|200|1 Asparagus Celery Cauliflower Beetroot Parsnip Mushroom|1909,3,4Sairern,s'eːrərn|1708,3,4Serrer,s'erer|782,1,4Serer,s'erer|200,0,4Selleri,s'eleri
animal|29232|500|2 Panther Porcupine Badger Tortoise Kangaroo Rabbit|1897,2,4Patsile,p'atsajl|1200,2,4Patseel,p'atsiːl|767,1,4Padžer,p'adʒer|500,0,4Padger,p'adger
bird|33667|300|1 Penguin Nightingale Sparrow Flamingo Budgerigar Canary|1366,2,4Nas1lle,n'asləl|1184,1,4Najt1lol,n'ajtlol|767,1,4Najdžel,n'ajdʒel|300,0,4Naitingeel,n'ajtiŋgeːl
toy|33667|300|5 Trampoline Roundabout Marbles Monopoly Backgammon Juggling|1540,2,4Cuf1l2or,k'uflor|1282,2,4Cuf1loll 2Hore,k'uflol h'oːr|1028,1,4Guk1lol,g'uklol|300,0,4Gugling,g'ugliŋg
sea|29232|100|1 Swordfish Mackerel Mermaid Submarine Narwhal Walrus|2023,2,4Nash1rer,n'aʃrə|1171,2,4Masle1cra,m'aslekra|786,1,4Mačel 1Krera,m'atʃel kr'era|158,0,4Makkerel,m'akerel
job|39904|300|5 Gardener Policeman Lumberjack Blacksmith Fisherman Plumber|1897,2,4Loompr2or,l'uːmpror|1704,2,4Lomper2hor,l'oːmpərhor|1328,2,4Lomper 2Hore,l'oːmper h'oːr|300,0,4Plumper,pl'umper
music|13281|100|1 Guitar Cymbals Harpsichord Bagpipes Tambourine Trumpet|1469,2,4Sim1fer,s'imfə|1175,2,4Simpal1fy,s'impalfi|884,1,4Simpal1zervi,s'impalzərvi|130,0,4Simpals,s'impals
ride|39904|500|5 Tractor Catamaran Motorbike Tram Stagecoach Ambulance|1366,2,4Ampegh,'ampəx|1276,2,4Ampack,'ampak|800,1,4Ampak,'ampak|500,0,4Ampulank,'ampulaŋk
country|39904|300|3 Canada Zimbabwe Argentina Tanzania Scotland Indonesia|1897,2,4Sainer,s'eːnə|1366,2,4Sanner,s'anə|852,1,4Zanja,z'anja|300,0,4Tansanja,t'ansanja
house|54553|400|5 Carpet Staircase Candlestick Curtain Radiator Bannister|1712,3,4Pan1f,p'anf|1410,1,4Pan1vi,p'anvi|789,1,4Panter 1Zervi,p'anter z'ərvi|400,0,4Pannister,p'anister
flower|67393|500|1 Geranium Cornflower Hydrangea Foxglove Sunflower Orchid|1958,2,4Grovg2eg,gr'ovgəg|1411,2,4Groflairg 2Heegheg,gr'ofleːrg h'iːxəg|1124,1,4Grovler,gr'ovler|500,0,4Korvlaver,k'orvlawer
sport|58311|400|3 Marathon Volleyball Karate Triathlon Wrestling Gymnastics|1851,3,4Sad2nend,s'adnənd|1420,2,4Sadlle 2Knond,s'adləl kn'ond|1296,2,4Tsasloll,ts'aslol|400,0,4Tjaslon,tj'aslon
tool|39904|100|2 Sandpaper Screwdriver Lawnmower Lantern Tarpaulin Trowel|1897,2,4Loom1slle,l'uːmsləl|1317,2,4Lomer1sloll,l'oːmerslol|875,1,4Lomer 1Slol,l'omer sl'ol|100,0,4Loomaver,l'oːmawer
wear|54631|400|0 Tracksuit Tuxedo Slippers Jacket Pyjamas Garters|1897,2,4Dyret2heg,d'ajrəthəg|1383,2,4Deeret 2Heegheg,d'iːrət h'iːxəg|1309,2,4Tratsit,tr'atsit|400,0,4Trakvit,tr'akwit
bug|67393|100|5 Butterfly Bumblebee Scorpion Caterpillar Dragonfly Earwig|1897,2,4Dyreg,d'ajrəg|1366,2,4Irreg,'irəg|1355,2,4Irrig,'irig|100,0,4Iirvig,'iːrwig
drink|23175|500|4 Tequila Burgundy Cappuccino Cordial Whisky Milkshake|1897,2,4Iser,'ajsə|1366,2,4Isser,'isə|767,1,4Iči,'itʃi|500,0,4Viski,w'iski
job|61667|400|4 Barber Gardener Electrician Butcher Carpenter Pirate|1534,2,4Knarter,kn'artər|1345,2,4Knarginter,kn'arginter|1322,2,4Crarrenter,kr'arenter|400,0,4Karpenter,k'arpenter
bird|67393|500|4 Penguin Parrot Flamingo Ostrich Turkey Budgerigar|1897,2,4Droos2or,dr'uːsor|1422,2,4Drosser 2Hore,dr'osə h'oːr|1124,1,4Druži,dr'uʒi|500,0,4Turkee,t'urkeː
sweet|61667|500|3 Custard Tiramisu Shortbread Pudding Flapjack Profiterole|2023,2,4Pawsh1rer,p'awʃrə|1382,2,4Poosen1crer,p'uːsəŋkrə|980,1,4Putin1krera,p'utiŋkrera|500,0,4Putting,p'utiŋg
kitchen|39904|100|2 Microwave Cutlery Colander Dishwasher Chopsticks Kettle|1897,2,4Grooser,gr'uːsər|1282,2,4Grosser,gr'oser|649,1,4Gorter,g'orter|100,0,4Kollanter,k'olanter
music|23175|500|0 Accordion Guitar Glockenspiel Ukulele Cornet Piccolo|1897,2,4Grooseln,gr'uːsəln|1193,2,4Grossoln,gr'osoln|984,1,4Gorčon,g'ortʃon|500,0,4Akkortjon,'akortjon
food|33667|100|2 Mustard Burrito Porridge Popcorn Mayonnaise Spaghetti|1759,2,4Por1s2eg,p'orsəg|1363,2,4Por1sy 2Heegheg,p'orsi h'iːxeg|1118,1,4Porid1vi,p'oridvi|145,0,4Porrid,p'orid
myth|60660|500|1 Leprechaun Unicorn Pinocchio Centaur Werewolf Medusa|1909,3,4Moner,m'oːnər|1748,3,4Monnor,m'onor|718,1,4Unorn,'unorn|500,0,4Unnikorn,'unikorn
sport|39904|500|1 Football Skateboard Marathon Snooker Gymnastics Basketball|1834,2,4Stas2nond,st'asnond|1366,2,4Stasreser,st'asrəsə|1124,1,4Statrot,st'atrot|500,0,4Skattepoort,sk'atepoːrt
house|13281|200|3 Blanket Candlestick Bannister Bathtub Lampshade Carpet|2023,2,4Pasheff,p'aʃəf|1366,2,4Paskeff,p'askəf|1233,2,4Pascup,p'askup|200,0,4Pastup,p'astup
flower|13281|100|1 Pansy Carnation Gardenia Marigold Lavender Daffodil|1768,2,4Han1f2eg,h'anfəg|1282,2,4Han1fy 2Heegheg,h'anfi h'iːxeg|800,1,4Hanin1zervi,x'aninzərvi|130,0,4Karnasen,k'arnasen
sea|54553|500|1 Mackerel Swordfish Sardine Lighthouse Walrus Barracuda|1909,3,4Saifess,s'eːfəs|1712,3,4Seffiss,s'efis|769,1,4Zervis,z'ərvis|500,0,4Svorvis,sw'orvis
tool|54631|300|2 Lawnmower Sandpaper Bucket Flowerpot Broomstick Pitchfork|1897,2,4Paws1er,p'awsə|1366,2,4Putset1fer,p'utsətfə|767,1,4Pučet 1Zervi,p'utʃet z'ərvi|300,0,4Pukket,p'uket
sweet|61667|100|4 Shortbread Custard Pavlova Profiterole Caramel Marshmallow|1897,2,4Gaille,g'eːləl|1366,2,4Carrel,k'arəl|645,1,4Karel,k'arel|100,0,4Karramel,k'aramel
job|13281|400|3 Electrician Policeman Carpenter Librarian Pirate Fisherman|1897,2,4Dyron,d'ajrən|1366,2,4Dirron,d'irən|706,1,4Dirjan,d'irjan|400,0,4Liprarjan,l'iprarjan
bug|54631|400|2 Caterpillar Scorpion Millipede Maggot Grasshopper Ladybird|1897,2,4Meeret,m'iːrət|1361,2,4Merret,m'eret|888,1,4Milit,m'ilit|400,0,4Millipiit,m'ilipiːt
toy|58311|100|1 Tiddlywinks Jigsaw Teddy Trampoline Roundabout Chess|1999,3,4Thease,θ'eːs|1683,3,4Thesse,θ'ese|1296,2,4Sikso,s'ikso|100,0,4Giksoo,g'iksoː
myth|58311|200|2 Cinderella Gandalf Dragon Vampire Unicorn Leprechaun|1880,3,4Deer1crem,d'iːrkrəm|1399,2,4Deere1crer,d'iːrəkrə|1296,2,4Traggon1cra,tr'agoŋkra|200,0,4Tragon,tr'agon
country|61667|200|5 Belgium Mongolia Bulgaria Scotland Guatemala Vietnam|1897,2,4Fit1rawr,f'itrawr|1322,2,4Fit1loll,f'itlol|748,1,4Vitnam 1Slol,v'itnam sl'ol|200,0,4Viitnam,v'iːtnam
music|61667|200|0 Bongos Saxophone Trombone Harmonica Bagpipes Harpsichord|1508,2,4Pon1crer,p'oŋkrə|1322,2,4Pongchos1cra,p'oŋxoskra|685,1,4Ponhos 1Krera,p'oŋxos kr'era|200,0,4Pongos,p'oŋgos
wear|13281|500|3 Mittens Kimono Pyjamas Bonnet Balaclava Trousers|1897,2,4Beemess,b'iːməs|1282,2,4Bemmess,b'emes|651,1,4Benet,b'ənet|500,0,4Ponnet,p'onet
veg|33667|100|4 Cabbage Asparagus Turnip Beetroot Parsnip Radish|1366,2,4Brafneff,br'afnəf|1222,2,4Brapnip,br'apnip|1201,2,4Prannip,pr'anip|145,0,4Parnip,p'arnip
town|54631|500|3 Oxford Cambridge Sunderland Middlesbrough Peterborough Manchester|1897,2,4Meefer,m'iːfə|1366,2,4Meffer,m'efə|691,1,4Mislespu,m'islespu|500,0,4Mitlesproo,m'itlesproː
fruit|58311|500|2 Pomegranate Tangerine Kumquat Clementine Banana Cranberry|1693,3,4Brond2or,br'oːndoːr|1366,2,4Grunsed,gr'unsəd|793,1,4Grunčjat,gr'untʃjat|500,0,4Kunkvat,k'uŋkwat
house|29232|200|1 Radiator Chandelier Blanket Candlestick Bannister Letterbox|1897,2,4Saiser,s'eːsər|1282,2,4Sassir,s'asir|952,1,4Zantir,z'antir|200,0,4Tanteliir,t'anteliːr
animal|33667|100|0 Panther Badger Alligator Antelope Armadillo Hamster|1897,2,4Paisile,p'eːsajl|1221,2,4Passeel,p'asiːl|682,1,4Paser,p'aser|145,0,4Panser,p'anser
food|67393|100|2 Hamburger Popcorn Gravy Dumpling Pancake Macaroni|1897,2,4Gaifer,g'eːfə|1366,2,4Gaffer,g'afə|1355,2,4Gaffy,g'afi|100,0,4Gravi,gr'avi
sea|39904|100|1 Narwhal Lighthouse Sardine Submarine Walrus Barracuda|2023,2,4Lash1rer,l'aʃrə|1323,2,4Laghis1cra,l'axiskra|996,1,4Lajsajs1krera,l'ajsajskrera|100,0,4Laisaus,l'ajsaws
kitchen|29232|300|4 Toaster Saucer Chopsticks Ladle Dishwasher Corkscrew|1897,2,4Tsysile,ts'ajsajl|1220,2,4Tisseel,t'isiːl|984,1,4Tišer,t'iʃer|300,0,4Tisvaser,t'iswaser
music|54631|300|0 Trombone Saxophone Bagpipes Glockenspiel Trumpet Accordion|1897,2,4Trawr1crer,tr'awrkrə|1309,2,4Tron1cra,tr'oŋkra|783,1,4Tromben 1Krera,tr'ombən kr'era|300,0,4Trompoon,tr'ompoːn
country|58311|400|0 Morocco Indonesia Madagascar Mongolia Tanzania Argentina|1756,3,4Men1cr2eg,m'øŋkreg|1447,2,4Monne1crer 2Heegheg,m'onəkrə h'iːxəg|1063,1,4Mono1krera,m'onokrera|400,0,4Morroko,m'oroko
veg|29232|500|4 Pepper Courgette Broccoli Asparagus Marrow Parsnip|1897,2,4Gailer,g'eːlə|1366,2,4Galler,g'alə|1171,2,4Marra,m'ara|500,0,4Marrau,m'araw
sweet|33667|400|1 Toffee Tiramisu Brownie Meringue Shortbread Trifle|1897,2,4Dyrmer,d'ajrmə|1366,2,4Deeremer,d'iːrəmə|1201,2,4Tirramu,t'iramu|400,0,4Tirramisu,t'iramisu
city|60660|200|4 Melbourne Marrakesh Kathmandu Bangkok Budapest Copenhagen|2024,3,4Goo3tar,g'uːtar|1738,3,4Gutte1ff,g'utef|956,1,4Pute1zervi,p'utezərvi|200,0,4Puttapest,p'utapest
myth|54631|400|1 Werewolf Kraken Dragon Cinderella Rapunzel Unicorn|1407,2,4Knar1crer,kn'arkrə|1309,2,4Crarren1cra,kr'areŋkra|782,1,4Kraren 1Krera,kr'aren kr'era|400,0,4Krakken,kr'aken
drink|60660|500|2 Vodka Smoothie Cordial Cocoa Coffee Bitter|1909,3,4Grosle,gr'oːsəl|1708,3,4Grossall,gr'osal|984,1,4Gorčal,g'ortʃal|500,0,4Kortjal,k'ortjal
house|39904|300|4 Wardrobe Candlestick Letterbox Blanket Carpet Mattress|1408,2,4Knar1fer,kn'arfə|1276,2,4Crarret1fy,kr'aretfi|992,1,4Krared1zervi,kr'aredzərvi|300,0,4Karpet,k'arpet
toy|23175|300|0 Dominoes Trampoline Tiddlywinks Frisbee Roundabout Monopoly|1897,2,4Tsoon1e2heg,ts'uːnəhəg|1343,2,4Tsonn1y 2Heegheg,ts'oni h'iːxeg|1006,1,4Tomono1vi,t'omonovi|300,0,4Tomminoos,t'ominoːs
fruit|54553|400|2 Banana Clementine Pomegranate Tangerine Cranberry Mandarin|1851,3,4Bronjer,br'oːndʒər|1436,1,4Ponger,p'oŋgər|750,1,4Pomegrete,p'omegrətə|400,0,4Pommegraneet,p'omegraneːt
animal|61667|300|5 Hedgehog Badger Kangaroo Chipmunk Tortoise Alligator|1505,2,4Lak1fer,l'akfə|1124,1,4Lago1rvi,l'agorvi|743,1,4Algor 1Zervi,'algor z'ərvi|300,0,4Alligator,'aligator
flower|23175|400|4 Cornflower Gardenia Begonia Dandelion Crocus Hydrangea|1897,2,4Knoo1grer,kn'uːgrə|1162,2,4Cro1cra,kr'okra|839,1,4Krokus1krera,kr'okuskrera|400,0,4Krokkus,kr'okus
music|13281|300|3 Marimba Saxophone Accordion Piano Tambourine Banjo|1389,2,4Gan1slle,g'ansləl|1187,2,4Ganno1sloll,g'anoːslol|757,1,4Pjano 1Slol,pj'ano sl'ol|300,0,4Pjanno,pj'ano
wear|54553|300|4 Trousers Corset Dungarees Tracksuit Tuxedo Moccasin|1777,3,4Dokt,d'oːkt|1436,1,4Tukt,t'ukt|738,1,4Tuktidu,t'uktidu|300,0,4Tukseto,t'ukseto
sport|23175|500|4 Marathon Darts Basketball Badminton Karate Netball|1688,2,4Knars2eg,kn'arsəg|1366,2,4Knargess 2Heegheg,kn'argəs h'iːxəg|1162,2,4Crarret,kr'aret|500,0,4Karreet,k'areːt
kitchen|33667|400|5 Cupboard Wok Casserole Microwave Teacup Chopsticks|1897,2,4Tsoo2knond,ts'uːknond|1539,2,4Tsokte2knond,ts'oːktəknond|1282,2,4Tsoktiks,ts'oːktiks|400,0,4Toptiks,t'optiks
sea|29232|300|3 Oyster Plankton Stingray Anchor Lobster Submarine|1668,2,4Sanger2heg,s'aŋgərhəg|1366,2,4Sanger 2Heegheg,s'aŋgər h'iːxəg|1196,2,4Sangor,s'aŋgor|300,0,4Antor,'antor
veg|33667|300|0 Cucumber Pumpkin Pepper Broccoli Asparagus Mushroom|1282,2,4Cufler,k'ufler|1201,2,4Cucler,k'ukler|736,1,4Kukler,k'uklər|300,0,4Kukkumper,k'ukumper
tool|60660|100|1 Spanner Paintbrush Pitchfork Screwdriver Flowerpot Deckchair|1851,3,4Peelpress,p'iːlprəs|1735,3,4Peelpruss,p'iːlprus|718,1,4Pemprus,p'emprus|100,0,4Peemprus,p'eːmprus
sweet|13281|400|0 Lollipop Marshmallow Marmalade Sorbet Profiterole Tiramisu|1897,2,4Slooroo,sl'uːruː|1282,2,4Slorrofow,sl'orofoː|622,1,4Slolop,sl'olop|400,0,4Lollipop,l'olipop
myth|13281|400|2 Pinocchio Gandalf Wizard Unicorn Cinderella Minotaur|1897,2,4Ised,'ajsəd|1366,2,4Issed,'isəd|1124,1,4Israt,'israt|400,0,4Vissart,w'isart
country|58311|100|2 Morocco Portugal Mexico Madagascar Colombia Guatemala|1538,2,4Maifeck,m'eːfək|1360,2,4Meffick,m'efik|1296,2,4Mekseck,m'eksek|100,0,4Meksiko,m'eksiko
bird|33667|500|1 Partridge Canary Budgerigar Turkey Sparrow Flamingo|1897,2,4Crai1rer,kr'eːrə|1282,2,4Crarre1ghra,kr'arexra|974,1,4Krare1krera,kr'arekrera|500,0,4Kannari,k'anari
city|23175|500|2 Dublin Stockholm Chicago Bangkok Helsinki Copenhagen|1897,2,4Deeg1le,d'iːgəl|1218,2,4Deggu1soll,d'egusol|846,1,4Dehgo 1Slol,d'eɣgo sl'ol|500,0,4Tikkago,t'ikago
food|39904|300|4 Crumpet Mustard Burrito Macaroni Risotto Porridge|1870,2,4Rif2nond,r'ifnond|1276,2,4Rif1loll,r'iflol|826,1,4Rivuto1slol,r'ivutoslol|300,0,4Rissoto,r'isoto
kitchen|29232|400|4 Wok Cutlery Tablecloth Ladle Casserole Grater|1897,2,4Kaiseln2eg,k'eːsəlnəg|1366,2,4Casseln 2Heegheg,k'asəln h'iːxəg|1201,2,4Cassoln,k'asoln|400,0,4Kasserool,k'aseroːl
flower|29232|100|3 Sunflower Petunia Cornflower Marigold Magnolia Foxglove|1897,2,4Poolt2or,p'uːltor|1280,2,4Polt 2Hore,p'oːlt h'oːr|658,1,4Marolt,m'arolt|158,0,4Marrigolt,m'arigolt
ride|54553|500|3 Steamboat Hovercraft Unicycle Minibus Helicopter Ambulance|1909,3,4Meeneff,m'iːnəf|1712,3,4Minnuff,m'inuf|731,1,4Minibuv,m'inibuv|500,0,4Minnipus,m'inipus
sky|39904|200|4 Hailstone Starlight Sunshine Satellite Meteor Jupiter|1897,2,4Smeed2or,sm'iːdor|1538,2,4Smaideld 2Hore,sm'eːdəld h'oːr|1276,2,4Smeddor,sm'edor|200,0,4Metteer,m'eteːr
job|13281|300|2 Librarian Conductor Acrobat Bricklayer Blacksmith Astronaut|1988,2,4Akt2or,'aktor|1366,2,4Akter 2Hore,'aktə h'oːr|667,1,4Akrete,'akrətə|300,0,4Akropat,'akropat
drink|33667|100|2 Champagne Coffee Cappuccino Cocoa Cordial Claret|1366,2,4Cupser,k'upsə|1201,2,4Copso,k'opso|682,1,4Kapukso,k'apukso|145,0,4Kappuksino,k'apuksino
tool|67393|300|1 Ladder Chisel Paintbrush Lawnmower Broomstick Tarpaulin|1897,2,4Tysile,t'ajsajl|1393,2,4Tisseel,t'isiːl|1355,2,4Tissell,t'isel|300,0,4Tissel,t'isel
house|13281|100|0 Bookcase Mattress Candlestick Blanket Chandelier Carpet|1897,2,4Paws2hor,p'awshor|1366,2,4Poosess 2Hore,p'uːsəs h'oːr|1175,2,4Pussess,p'uses|130,0,4Puukees,p'uːkeːs
sea|13281|500|2 Submarine Barracuda Barnacle Anchor Oyster Lobster|1897,2,4Fraimel,fr'eːməl|1366,2,4Frammel,fr'aməl|725,1,4Varmel,v'arməl|500,0,4Parnakel,p'arnakəl
myth|29232|300|0 Goblin Unicorn Cinderella Dragon Gandalf Cyclops|1897,2,4Cawfn2or,k'awfnor|1366,2,4Cuffon 2Hore,k'ufən h'oːr|1188,2,4Cuppin,k'upin|300,0,4Goplin,g'oplin
wear|58311|400|4 Waistcoat Pyjamas Bikini Tracksuit Leggings Slippers|1909,3,4Thais2eg,θ'eːsəg|1538,2,4Sleesengs 2Heegheg,sl'iːsəŋs h'iːxəg|1296,2,4Slissings,sl'isiŋs|400,0,4Legings,l'egiŋs
country|54553|400|0 Iceland Indonesia Tanzania Madagascar Finland Canada|1851,3,4San1slle,s'ansləl|1089,1,4Zan1slol,z'anslol|718,1,4Isant,'isant|400,0,4Isselant,'iselant
ride|29232|100|1 Aeroplane Pushchair Unicycle Helicopter Hovercraft Scooter|1897,2,4Pawsel2heg,p'awsəlhəg|1366,2,4Poosle 2Heegheg,p'uːsəl h'iːxəg|1171,2,4Pustall,p'ustal|158,0,4Pusteer,p'usteːr
animal|33667|500|2 Antelope Leopard Chipmunk Tortoise Elephant Reindeer|1897,2,4Fyf1rer,f'ajfrə|1282,2,4Feefmun1cra,f'iːfmuŋkra|1176,1,4Tipmun1kra,t'ipmuŋkra|500,0,4Tipmunk,t'ipmuŋk
bug|33667|200|3 Woodlouse Mosquito Beetle Butterfly Centipede Scorpion|1897,2,4Poonl2or,p'uːnlor|1366,2,4Ponler 2Hore,p'oːnlə h'oːr|1235,2,4Ponly,p'oːnli|200,0,4Puttervli,p'utervli
kitchen|23175|300|2 Blender Toaster Spatula Grater Corkscrew Chopsticks|1897,2,4Saider,s'eːdə|1366,2,4Sadder,s'adə|637,1,4Spata,sp'ata|300,0,4Spattula,sp'atula
food|33667|300|2 Pickle Dumpling Crumpet Popcorn Macaroni Mustard|1467,2,4Grun1ser,gr'unsə|1201,2,4Grumpet1sy,gr'umpetsi|834,1,4Grumpet 1Zervi,gr'umpet z'ərvi|300,0,4Krumpet,kr'umpet
town|39904|300|3 Cambridge Manchester Blackpool Bournemouth Portsmouth Swansea|1371,2,4Par1crer,p'arkrə|1198,1,4Pajrnis1kra,p'ajrniskra|1075,1,4Pajrnajs1krera,p'ajrnajskrera|300,0,4Paurnemaus,p'awrnemaws
tool|54553|100|3 Hacksaw Wheelbarrow Flowerpot Toolbox Screwdriver Bucket|1988,3,4Spu3grand,sp'ugrand|1728,3,4Spuks,sp'uks|1124,1,4Tupoks,t'upoks|100,0,4Tuulpoks,t'uːlpoks
veg|23175|200|1 Mushroom Turnip Carrot Cucumber Parsnip Asparagus|1897,2,4Sawnf2or,s'awnfor|1407,2,4Sunnef2hor,s'unəfhor|1282,2,4Sunniff,s'unif|200,0,4Turnip,t'urnip
fruit|54631|300|3 Kumquat Clementine Nectarine Pineapple Pomegranate Raspberry|1377,2,4Pilp1lle,p'ilpləl|1309,2,4Pinnip1loll,p'iniplol|802,1,4Pinipel1slol,p'inipəlslol|300,0,4Pinniipel,p'iniːpəl
wear|29232|100|3 Leggings Tracksuit Trousers Garters Mittens Bonnet|1897,2,4Roosers,r'uːsərs|1282,2,4Rossirs,r'osirs|1171,2,4Grotters,gr'oters|158,0,4Garters,g'arters
sky|23175|400|2 Rainbow Comet Lightning Starlight Drizzle Blizzard|1735,2,4Lazger,l'azgə|1282,2,4Lasnaingo,l'asneːŋgo|1162,2,4Latning,l'atniŋg|400,0,4Laitning,l'ajtniŋg
sea|13281|200|0 Walrus Submarine Lighthouse Jellyfish Plankton Lobster|1897,2,4Ailess,'eːləs|1366,2,4Alless,'aləs|670,1,4Jalus,j'alus|200,0,4Valrus,w'alrus
bug|67393|100|1 Bumblebee Hornet Ladybird Cricket Woodlouse Grasshopper|1897,2,4Roost1rer,r'uːstrə|1366,2,4Ronnet1rer,r'onətrə|1124,1,4Ronet1rera,r'onetrera|100,0,4Hornet,h'ornet
country|29232|100|1 Bulgaria Canada Tanzania Greenland Portugal Australia|1897,2,4Gain1rer,g'eːnrə|1284,2,4Gannos1ra,g'anoːsra|980,1,4Kanta1kra,k'antakra|158,0,4Kannata,k'anata
city|54553|100|3 Stockholm Copenhagen Amsterdam Havana Barcelona Kathmandu|1909,3,4Afem,'aːfəm|1436,1,4Avem,'avəm|765,1,4Avarma,'avarma|100,0,4Havana,h'avana
sport|23175|400|0 Badminton Fencing Darts Marathon Karate Skateboard|1524,2,4Pasn2or,p'asnor|1366,2,4Passeln 2Hore,p'asəln h'oːr|1162,2,4Patton,p'aton|400,0,4Patminton,p'atminton
animal|23175|500|2 Cheetah Squirrel Leopard Giraffe Alligator Elephant|1366,2,4Lebreff,l'ebrəf|1224,2,4Lebrap,l'ebrap|1124,1,4Leprat,l'eprat|500,0,4Leepart,l'eːpart
toy|54553|400|1 Jigsaw Roundabout Rattle Teddy Football Marbles|1851,3,4Rantewt,r'antəwt|1731,3,4Rantawt,r'antawt|718,1,4Rajntajt,r'ajntajt|400,0,4Rauntapaut,r'awntapawt
drink|23175|500|0 Cider Buttermilk Sherry Squash Espresso Cocoa|1897,2,4Surteer,s'urtiːr|1190,2,4Surtair,s'urteːr|637,1,4Siter,s'iter|500,0,4Sitter,s'iter
town|54553|100|1 Swansea Plymouth Bournemouth Sunderland Bristol Aberdeen|1909,3,4Creemews,kr'iːməws|1777,3,4Crimmaws,kr'imaws|1712,3,4Plimmaws,pl'imaws|100,0,4Plimmaus,pl'imaws
fruit|54631|200|0 Banana Nectarine Tangerine Pomegranate Gooseberry Clementine|1897,2,4Beener,b'iːnə|1366,2,4Benner,b'enə|675,1,4Benana,b'ənana|200,0,4Pannana,p'anana
flower|23175|400|1 Buttercup Petunia Cornflower Hydrangea Lavender Dandelion|1897,2,4Paws2nond,p'awsnond|1366,2,4Pooser 2Knond,p'uːsə kn'ond|984,1,4Peča,p'etʃa|400,0,4Pettunja,p'etunja
bug|61667|300|2 Millipede Mosquito Bumblebee Ladybird Scorpion Caterpillar|2018,2,4Pump2eg,p'umpəg|1399,2,4Pumper 2Heegheg,p'umpə h'iːxəg|800,1,4Pumpi,p'umpi|300,0,4Pumplepii,p'umplepiː
music|33667|100|2 Mandolin Marimba Clarinet Harmonica Guitar Tambourine|1929,2,4Gails1lle,g'eːlsləl|1366,2,4Galleres1lle,g'alərəsləl|986,1,4Klaret1lol,kl'aretlol|145,0,4Klarrinet,kl'arinet
sky|60660|200|4 Meteor Thunder Blizzard Hurricane Moonlight Satellite|1851,3,4Munded,m'undəd|1259,1,4Munlid1vi,m'unlidvi|901,1,4Munlajd1zervi,m'unlajdzərvi|200,0,4Muunlait,m'uːnlajt
kitchen|13281|100|4 Dishwasher Kettle Spatula Grater Ladle Blender|1897,2,4Roosle,r'uːsəl|1282,2,4Rossill,r'osil|1175,2,4Rettell,r'etel|130,0,4Lattel,l'atəl
myth|54631|500|5 Goldilocks Medusa Bigfoot Werewolf Vampire Pegasus|1897,2,4Peek2nond,p'iːknond|1538,2,4Paigess 2Knond,p'eːgəs kn'ond|1309,2,4Peggoss,p'egos|500,0,4Pegasus,p'egasus
job|67393|300|3 Policeman Lumberjack Bricklayer Butcher Detective Carpenter|1897,2,4Pawser,p'awsər|1392,2,4Pooser,p'uːsər|684,1,4Puter,p'uter|300,0,4Putter,p'uter
sweet|13281|500|2 Profiterole Marzipan Marshmallow Lollipop Flapjack Pavlova|1897,2,4Faimer,f'eːmə|1220,2,4Famma,f'ama|1124,1,4Vramalaj,vr'amalaj|500,0,4Marmalau,m'armalaw
drink|54553|400|2 Absinthe Milkshake Squash Cappuccino Buttermilk Champagne|1851,3,4Swa1slle,sw'asləl|964,1,4Čja1slol,tʃj'aslol|767,1,4Čjas,tʃj'as|400,0,4Skvas,skw'as
fruit|33667|200|3 Blackcurrant Mandarin Damson Cranberry Raspberry Gooseberry|1366,2,4Plamp1er,pl'ampə|1121,1,4Plampi1vi,pl'ampivi|802,1,4Plampi 1Zervi,pl'ampi z'ərvi|200,0,4Kramperi,kr'amperi
house|67393|200|5 Doormat Television Staircase Letterbox Armchair Lampshade|1897,2,4Lait2nond,l'eːtnond|1412,2,4Laghet 2Knond,l'axət kn'ond|729,1,4Laket,l'aket|200,0,4Lamseet,l'amseːt
wear|58311|400|2 Garters Waistcoat Necktie Leggings Cardigan Pyjamas|1870,3,4Knug1l2or,kn'ugloːr|1364,2,4Nuc1loll 2Hore,n'uklol h'oːr|1166,1,4Nukti1slol,n'uktislol|400,0,4Nektii,n'ektiː
music|13281|400|0 Saxophone Didgeridoo Tambourine Harmonica Accordion Mandolin|1366,2,4Sad1lle,s'adləl|894,1,4Sak1lol,s'aklol|635,1,4Sakson 1Slol,s'akson sl'ol|400,0,4Saksovoon,s'aksovoːn
town|61667|400|5 Sunderland Birmingham Canterbury Cambridge Bournemouth Portsmouth|1528,2,4Grom1slle,gr'omsləl|1124,1,4Gromi1slol,gr'omislol|697,1,4Gormajs 1Slol,g'ormajs sl'ol|400,0,4Pormaus,p'ormaws
country|13281|100|1 Denmark Norway Madagascar Indonesia Argentina Mongolia|1897,2,4Meerer,m'iːrə|1366,2,4Merrer,m'erə|1175,2,4Norre,n'ore|130,0,4Norvee,n'orweː
flower|29232|500|4 Hydrangea Foxglove Marigold Carnation Geranium Crocus|1408,2,4Gor1crer,g'orkrə|1002,1,4Gorjun1kra,g'orjuŋkra|724,1,4Gorjum,g'orjum|500,0,4Gerranjum,g'eranjum
ride|60660|100|4 Motorbike Catamaran Helicopter Scooter Aeroplane Rowboat|1124,1,4Rapler,r'aplər|747,1,4Arpler,'arplər|246,0,4Aarpleen,'aːrpleːn|100,0,4Aaropleen,'aːropleːn
bug|39904|100|5 Dragonfly Butterfly Glowworm Beetle Cockroach Scorpion|1897,2,4Groofen2heg,gr'uːfənhəg|1538,2,4Grofon 2Heegheg,gr'oːfən h'iːxəg|1276,2,4Groppon,gr'opon|100,0,4Skorpjon,sk'orpjon
bird|13281|100|5 Flamingo Cuckoo Budgerigar Partridge Nightingale Peacock|1897,2,4Pawchawch,p'awxawx|1221,2,4Poocook,p'uːkuːk|1175,2,4Pickock,p'ikok|130,0,4Piikok,p'iːkok
myth|23175|200|1 Goldilocks Gandalf Centaur Pegasus Banshee Goblin|1897,2,4Gain1crer,g'eːŋkrə|1366,2,4Gannosel1crer,g'anoːsəlkrə|1162,2,4Gantal1cra,g'antalkra|200,0,4Gantalv,g'antalv
veg|54631|300|3 Artichoke Celery Carrot Courgette Cucumber Parsnip|1873,2,4Card2or,k'ardor|1460,2,4Carsad 2Hore,k'arsad h'oːr|767,1,4Kajržet,k'ajrʒet|300,0,4Kaurget,k'awrget
sweet|13281|100|4 Meringue Profiterole Tiramisu Chocolate Nougat Gingerbread|1897,2,4Naik2nond,n'eːknond|1538,2,4Nagess 2Knond,n'aːgəs kn'ond|1219,2,4Naggat 2Knond,n'agat kn'ond|130,0,4Naugat,n'awgat
sky|58311|500|5 Starlight Tornado Satellite Meteor Neptune Jupiter|1851,3,4Cop1lle,k'opləl|1366,2,4Copper1slle,k'opərsləl|907,1,4Koputer 1Slol,k'oputer sl'ol|500,0,4Guppiter,g'upiter
food|33667|300|3 Casserole Popcorn Pickle Macaroni Hamburger Spaghetti|1366,2,4Mafrer,m'afrə|1201,2,4Macre,m'akre|725,1,4Makrare,m'akrare|300,0,4Makkaroni,m'akaroni
drink|29232|200|2 Absinthe Cappuccino Sherry Smoothie Burgundy Buttermilk|1897,2,4Seef2or,s'iːfor|1388,2,4Seffe2hor,s'efəhor|1124,1,4Zevi,z'əvi|200,0,4Serri,s'eri
town|61667|300|3 Peterborough Plymouth Brighton Bristol Birmingham Middlesbrough|1879,2,4Priz2nond,pr'iznond|1462,2,4Prizdeld 2Knond,pr'izdəld kn'ond|1360,2,4Prizdold,pr'izdold|300,0,4Pristol,pr'istol
fruit|23175|200|3 Cranberry Strawberry Clementine Damson Tangerine Lemon|1897,2,4Tsaiseln,ts'eːsəln|1282,2,4Tsassoln,ts'asoln|694,1,4Tasun,t'asun|200,0,4Tamson,t'amson
ride|13281|300|1 Motorbike Rowboat Hovercraft Helicopter Ambulance Minibus|1502,2,4Bras2hor,br'ashor|1289,2,4Braffoss 2Hore,br'afos h'oːr|1196,2,4Brappot,br'apot|300,0,4Raupoot,r'awpoːt
toy|13281|200|1 Boomerang Puppet Roundabout Monopoly Frisbee Dominoes|1897,2,4Boos2hor,b'uːshor|1538,2,4Bofaise 2Hore,b'oːfeːs h'oːr|1208,2,4Boppait,b'opeːt|200,0,4Puppet,p'upet
country|58311|200|5 Portugal Mexico Bulgaria Vietnam Mongolia Madagascar|1909,3,4Meeter,m'iːtər|1538,2,4Mater,m'aːtər|1007,1,4Matar,m'atar|200,0,4Mattagaskar,m'atagaskar
tool|23175|500|3 Chisel Hammer Broomstick Deckchair Lawnmower Sandpaper|1897,2,4Tsookter,ts'uːktər|1282,2,4Tsokter,ts'oːkter|637,1,4Tekter,t'ekter|500,0,4Tekteer,t'ekteːr
sea|58311|200|5 Walrus Swordfish Seahorse Sardine Haddock Octopus|1594,2,4Ogdoose,'oːgduːs|1366,2,4Ockedoose,'okəduːs|1296,2,4Oktuss,'oktus|200,0,4Oktopus,'oktopus
city|54553|200|5 Bangkok Copenhagen Budapest Berlin Stockholm Venice|1990,3,4Faim1er,f'eːmər|1721,3,4Fenni1tcher,f'enitʃer|1216,1,4Venaj1kra,v'enajkra|200,0,4Vennaik,v'enajk
music|29232|200|2 Tambourine Bagpipes Trumpet Accordion Saxophone Marimba|1897,2,4Trawr1lle,tr'awrləl|1197,2,4Troor1loll,tr'uːrlol|839,1,4Trumpet1lol,tr'umpetlol|200,0,4Trumpet,tr'umpet
sweet|33667|400|3 Brownie Toffee Profiterole Doughnut Chocolate Sorbet|1897,2,4Tsoon2hor,ts'uːnhor|1538,2,4Tsonegh 2Hore,ts'oːnəx h'oːr|1201,2,4Tonnuck,t'onuk|400,0,4Toonut,t'oːnut
food|23175|500|4 Gravy Macaroni Pancake Pickle Burrito Porridge|1897,2,4Praws2or,pr'awsor|1366,2,4Prusser 2Hore,pr'usə h'oːr|1124,1,4Prute,pr'utə|500,0,4Purrito,p'urito
kitchen|58311|200|4 Colander Saucepan Teaspoon Blender Teapot Cutlery|2008,3,4Teebd1a3tar,t'iːbdaːtar|1538,2,4Teeped1er,t'iːpədə|1296,2,4Tippot1ra,t'ipotra|200,0,4Tiipot,t'iːpot
drink|61667|500|1 Buttermilk Milkshake Cappuccino Limoncello Whisky Champagne|1605,2,4Mil1crer,m'ilkrə|1069,1,4Milše1kra,m'ilʃekra|767,1,4Milšek,m'ilʃek|500,0,4Milseek,m'ilseːk
myth|33667|400|2 Minotaur Cinderella Pinocchio Pegasus Phoenix Goldilocks|1897,2,4Ben1rer 2Hoor,b'enrə h'uːr|1279,2,4Benso1cra 2Hore,b'ensokra h'oːr|767,1,4Benočjo 1Krera,b'ənotʃjo kr'era|400,0,4Pinnokjo,p'inokjo
bug|39904|200|2 Millipede Caterpillar Tarantula Bumblebee Butterfly Mosquito|1897,2,4Tsaiser,ts'eːsə|1282,2,4Tsassa,ts'asa|820,1,4Talta,t'alta|200,0,4Tarrantula,t'arantula
animal|13281|400|5 Porcupine Tortoise Monkey Platypus Hedgehog Donkey|1366,2,4Solser,s'olsə|1175,2,4Tonse,t'onse|767,1,4Tonče,t'ontʃe|400,0,4Tonkee,t'oŋkeː
country|58311|300|2 Madagascar Bulgaria Belgium Indonesia Portugal Colombia|1999,3,4Please,pl'eːs|1417,2,4Plessem1er,pl'esəmə|1253,1,4Pležjum1zi,pl'eʒjumzi|300,0,4Pelgjum,p'elgjum
bird|61667|200|1 Nightingale Seagull Flamingo Budgerigar Kingfisher Blackbird|1897,2,4Syger,s'ajgər|1366,2,4Sigger,s'igər|706,1,4Sigor,s'igor|200,0,4Siigul,s'iːgul
tool|54631|500|5 Wheelbarrow Spanner Flowerpot Tarpaulin Lawnmower Trowel|1897,2,4Braifle,br'eːfəl|1366,2,4Braffle,br'afəl|689,1,4Travjel,tr'avjel|500,0,4Travel,tr'awel
house|67393|200|4 Lampshade Doormat Bookcase Letterbox Doorbell Chandelier|1897,2,4Dawsle,d'awsəl|1366,2,4Drussle,dr'usəl|767,1,4Duržil,d'urʒil|200,0,4Tuurpel,t'uːrpel
city|23175|200|5 Marrakesh London Istanbul Copenhagen Berlin Helsinki|1366,2,4Led1rer,l'edrə|1124,1,4Leči1kra,l'etʃikra|767,1,4Elči 1Krera,'eltʃi kr'era|200,0,4Helsinki,h'elsiŋki
food|39904|100|3 Sausage Dumpling Sandwich Pancake Popcorn Hamburger|1394,2,4Pang1rer,p'aŋrə|1276,2,4Pangse1cra,p'aŋsekra|691,1,4Panhek 1Krera,p'aŋxek kr'era|100,0,4Pankeek,p'aŋkeːk
sweet|29232|400|2 Marmalade Trifle Sorbet Shortbread Pavlova Toffee|1487,2,4Slols2or,sl'olsor|1282,2,4Slolpess 2Hore,sl'olpes h'oːr|1255,2,4Slolpet 2Hore,sl'olpet h'oːr|400,0,4Sorpet,s'orpet
fruit|58311|400|2 Blackcurrant Cranberry Apricot Avocado Strawberry Raspberry|1851,3,4Abrel1slle,'abrəlsləl|1296,2,4Abrol1sloll,'abrolslol|816,1,4Abrol 1Slol,'abrol sl'ol|400,0,4Aprikot,'aprikot
wear|58311|400|3 Corset Waistcoat Jumper Jacket Kimono Garters|1909,3,4Goo1tle,g'uːtəl|1366,2,4Gu1ssle,g'usəl|1028,1,4Gašek1lol,g'aʃeklol|400,0,4Gakket,g'aket
veg|33667|400|2 Cucumber Aubergine Pepper Beetroot Potato Parsnip|1366,2,4Pefr1er,p'efrə|1201,2,4Pepre1sy,p'epresi|1071,1,4Peper1zervi,p'eperzərvi|400,0,4Pepper,p'eper
country|67393|100|4 Mongolia Madagascar Scotland Denmark Guatemala Australia|1897,2,4Saider,s'eːdə|1366,2,4Satter,s'atə|767,1,4Žjatema,ʒj'atema|100,0,4Gvattemala,gw'atemala
bug|13281|500|2 Tarantula Beetle Dragonfly Cockroach Maggot Bumblebee|1897,2,4Dyrgler,d'ajrglə|1259,2,4Deergly,d'iːrgli|1175,2,4Tragly,tr'agli|500,0,4Tragonvli,tr'agonvli
animal|61667|200|2 Gorilla Crocodile Giraffe Meerkat Squirrel Armadillo|1897,2,4Dyrf1rer,d'ajrfrə|1366,2,4Dirref1rer,d'irəfrə|744,1,4Dirav 1Krera,d'irav kr'era|200,0,4Girrav,g'irav
toy|54631|200|0 Rattle Trampoline Scrabble Chess Monopoly Boomerang|1897,2,4Rees2nond,r'iːsnond|1538,2,4Raiseel 2Knond,r'eːsiːl kn'ond|1309,2,4Rettell,r'etel|200,0,4Rattel,r'atəl
city|33667|500|3 Melbourne Stockholm Amsterdam Jakarta Copenhagen Budapest|1366,2,4Gaghrer,g'axrə|1201,2,4Gacre,g'akre|748,1,4Gakarete,g'akarətə|500,0,4Gakkarta,g'akarta
ride|58311|400|0 Catamaran Aeroplane Gondola Balloon Caravan Ambulance|1851,3,4Gal1slle,g'alsləl|1366,2,4Gallen1slle,g'alənsləl|1019,1,4Kataman1slol,k'atamanslol|400,0,4Kattamaran,k'atamaran
drink|67393|100|3 Tequila Lemonade Cappuccino Champagne Absinthe Burgundy|1389,2,4Fambon,f'ambən|1366,2,4Tambon,t'ambən|727,1,4Tamben,t'ambən|100,0,4Tampan,t'ampan
house|13281|500|2 Radiator Lampshade Umbrella Blanket Bathtub Wardrobe|1366,2,4Ung1slle,'uŋsləl|1101,1,4Un1slol,'uŋslol|667,1,4Unkra,'uŋkra|500,0,4Umprela,'umprela
music|39904|200|4 Saxophone Accordion Harpsichord Tambourine Piccolo Clarinet|1938,2,4Pyl2or,p'ajlor|1374,2,4Piller 2Hore,p'ilə h'oːr|1282,2,4Pighlo,p'ixlo|200,0,4Pikkolo,p'ikolo
veg|39904|100|5 Pepper Cauliflower Artichoke Courgette Cucumber Potato|1897,2,4Pawsay,p'awseː|1282,2,4Posso,p'oso|591,1,4Poto,p'oto|100,0,4Pottato,p'otato
tool|58311|400|1 Broomstick Hacksaw Tarpaulin Wheelbarrow Deckchair Pitchfork|1851,3,4Eks2egheg,'eksəxəg|1653,3,4Eks2eegheg,'eksiːxeg|1346,2,4Akso 2Heegheg,'akso h'iːxeg|400,0,4Haksoo,h'aksoː
town|61667|100|5 Edinburgh Bournemouth Nottingham Peterborough Aberdeen Birmingham|1897,2,4Dyrem,d'ajrəm|1366,2,4Dirrem,d'irəm|678,1,4Diram,d'iram|100,0,4Pirmingam,p'irmiŋgam
job|67393|300|1 Bricklayer Shepherd Lumberjack Astronaut Gardener Barber|1853,2,4Ref2nond,r'efnond|1512,2,4Refret 2Knond,r'efrət kn'ond|1124,1,4Revret,r'evret|300,0,4Severt,s'evert
food|54553|500|3 Dumpling Noodles Macaroni Lasagne Mayonnaise Sandwich|2007,3,4Las1le 3Tar,l'aːsəl t'ar|1730,3,4Las1aloll,l'aːsalol|1093,1,4Lasan1slol,l'asanslol|500,0,4Lassan,l'asan
sport|23175|400|3 Netball Darts Gymnastics Baseball Wrestling Bowling|2023,2,4Pash1rer,p'aʃrə|1162,2,4Pastal1cra,p'astalkra|710,1,4Pastal 1Krera,p'astal kr'era|400,0,4Passepal,p'asepal
sky|54553|300|0 Hurricane Rainbow Snowflake Lightning Moonlight Hailstone|1909,3,4Roo1sol,r'uːsoːl|1124,1,4Ru1slol,r'uslol|790,1,4Uričen 1Slol,'uritʃen sl'ol|300,0,4Hurrikeen,h'urikeːn
ride|54631|400|2 Hovercraft Tractor Tram Minibus Gondola Rowboat|1802,2,4Braf2nond,br'afnond|1366,2,4Braf1rer,br'afrə|901,1,4Traven1krera,tr'avəŋkrera|400,0,4Tram,tr'am
sweet|13281|200|1 Marzipan Crumble Custard Gingerbread Brownie Marmalade|1897,2,4Craw2nond,kr'awnond|1538,2,4Croomol 2Knond,kr'uːmoːl kn'ond|1211,2,4Crummol,kr'umoːl|200,0,4Krummel,kr'uməl
drink|23175|100|0 Smoothie Cordial Espresso Lemonade Cappuccino Champagne|1897,2,4Smaws1er,sm'awsə|1233,2,4Smuss1y,sm'usi|1071,1,4Smusi1zervi,sm'usizərvi|147,0,4Smuusii,sm'uːsiː
kitchen|67393|500|1 Saucer Saucepan Teaspoon Colander Casserole Toaster|2023,2,4Hoosh1rer,h'uːʃrə|1372,2,4Hossain1crer,h'oseːŋkrə|1048,1,4Sosan1krera,s'osaŋkrera|500,0,4Soosepan,s'oːsepan
country|33667|200|0 Australia Norway Mongolia Portugal Vietnam Madagascar|1897,2,4Ostrawr,'ostrawr|1262,2,4Ostroor,'ostruːr|682,1,4Ostralja,'ostralja|200,0,4Oostralja,'oːstralja
city|23175|300|0 Marrakesh Kathmandu Helsinki Copenhagen Madrid Berlin|1897,2,4Mee1r2or,m'iːror|1244,2,4Me1rry 2Hore,m'eri h'oːr|1081,1,4Mare1zervi,m'arezərvi|300,0,4Marrakes,m'arakes
bird|33667|200|2 Turkey Cuckoo Kingfisher Magpie Chicken Pelican|1897,2,4Cryfer,kr'ajfər|1201,2,4Criffer,kr'ifer|682,1,4Kiviser,k'iviser|200,0,4Kingviser,k'iŋviser
fruit|29232|300|0 Gooseberry Mandarin Raspberry Cherry Avocado Pomegranate|1533,2,4Hosp2or,h'ospor|1251,2,4Hospy 2Hore,h'ospi h'oːr|684,1,4Hosepi,x'osepi|300,0,4Guuseperi,g'uːseperi
animal|61667|300|1 Alligator Reindeer Porcupine Platypus Crocodile Leopard|1366,2,4Slen1fer,sl'enfə|1036,1,4Slejnti1rvi,sl'ejntirvi|717,1,4Slejntir 1Zervi,sl'ejntir z'ərvi|300,0,4Reintiir,r'ejntiːr
wear|58311|500|2 Balaclava Waistcoat Kimono Jumper Garters Leggings|1999,3,4Seer1s,s'iːrs|1366,2,4Tsirre1ser,ts'irəsə|1124,1,4Čino 1Zevi,tʃ'ino z'əvi|500,0,4Kimmono,k'imono
myth|13281|100|5 Minotaur Pinocchio Gargoyle Pegasus Phoenix Centaur|1396,2,4Seng1fer,s'eŋfə|1102,1,4Sengo1rvi,s'eŋgorvi|751,1,4Sengor 1Zervi,s'eŋgor z'ərvi|130,0,4Sentoor,s'entoːr
music|29232|100|3 Didgeridoo Bagpipes Saxophone Marimba Harpsichord Tambourine|1897,2,4Maif2nond,m'eːfnond|1538,2,4Mafer 2Knond,m'aːfə kn'ond|1282,2,4Maffa,m'afa|158,0,4Marrimpa,m'arimpa
toy|67393|400|4 Skittles Roundabout Monopoly Trampoline Frisbee Boomerang|1521,2,4Sles1mer,sl'esmə|1366,2,4Sles1crerrer,sl'eskrerə|742,1,4Vrispi 1Krera,vr'ispi kr'era|400,0,4Vrispii,vr'ispiː
drink|67393|400|1 Cordial Bitter Burgundy Lemonade Buttermilk Cappuccino|1897,2,4Pyd1yrer,p'ajdajrə|1366,2,4Pit1rer,p'itrə|1020,1,4Piter1krera,p'iterkrera|400,0,4Pitter,p'iter
flower|60660|100|1 Cornflower Daffodil Geranium Lavender Primrose Dandelion|1909,3,4Trafle,tr'aːfəl|1708,3,4Traffill,tr'afil|760,1,4Travil,tr'avil|100,0,4Tavotil,t'avotil
city|54631|100|2 Melbourne Copenhagen Barcelona London Berlin Toronto|1366,2,4Plerser,pl'ersə|828,1,4Plersa,pl'ərsa|601,0,4Parsela,p'arsela|100,0,4Parselona,p'arselona
bird|58311|300|3 Sparrow Vulture Partridge Woodpecker Blackbird Budgerigar|1834,3,4Utr2eg,'utreg|1604,2,4Utler2higheg,'utlərhixəg|762,1,4Utper,'utper|300,0,4Uutpeker,'uːtpeker
tool|23175|300|0 Spanner Screwdriver Tarpaulin Sandpaper Ladder Hammer|1897,2,4Saidr2eg,s'eːdrəg|1498,2,4Sadder2higheg,s'adərhixəg|1186,2,4Sadder,s'ader|300,0,4Spanner,sp'aner
house|29232|300|3 Chandelier Curtain Letterbox Blanket Candlestick Staircase|1366,2,4Plan1lle,pl'anləl|927,1,4Plan1lol,pl'anlol|701,1,4Plampit 1Slol,pl'ampit sl'ol|300,0,4Planket,pl'aŋket
kitchen|23175|300|4 Tablecloth Casserole Corkscrew Colander Grater Ladle|1897,2,4Graisile,gr'eːsajl|1197,2,4Grasseel,gr'asiːl|700,1,4Grasjer,gr'asjer|300,0,4Gratter,gr'ater
animal|67393|500|2 Armadillo Platypus Elephant Chipmunk Tortoise Alligator|1815,2,4Ros2nond,r'osnond|1366,2,4Lessen1crer,l'esəŋkrə|1069,1,4Elzan1krera,'elzaŋkrera|500,0,4Ellevant,'elevant
fruit|67393|300|4 Gooseberry Strawberry Pomegranate Avocado Coconut Mandarin|1897,2,4Knook1fe2heg,kn'uːkfəhəg|1380,2,4Knogeng1fer,kn'oːgəŋfə|1036,1,4Kokonug1vi,k'okonugvi|300,0,4Kokkonut,k'okonut
bug|39904|300|4 Locust Scorpion Beetle Caterpillar Cricket Tarantula|1897,2,4Crysess,kr'ajsəs|1282,2,4Crissess,kr'ises|658,1,4Krifket,kr'ifket|300,0,4Krikket,kr'iket
toy|39904|400|4 Roundabout Skittles Backgammon Tiddlywinks Hopscotch Dominoes|1748,2,4Opkef2heg,'opkəfhəg|1366,2,4Opkeff,'opkəf|1282,2,4Opcoss,'opkos|400,0,4Hopkot,h'opkot
wear|29232|100|0 Pyjamas Garters Leggings Dungarees Balaclava Raincoat|1613,2,4Pic1re2heg,p'ikrəhəg|1317,2,4Pigga1sry 2Heegheg,p'igasri h'iːxeg|1081,1,4Piga1zervi,p'igazərvi|158,0,4Pigamas,p'igamas
town|58311|400|4 Aberdeen Peterborough Portsmouth Canterbury Brighton Middlesbrough|1851,3,4Bras1lle,br'asləl|1366,2,4Pra1slle,pr'asləl|819,1,4Prajsun 1Slol,pr'ajsun sl'ol|400,0,4Praiton,pr'ajton
sport|23175|100|4 Hockey Fencing Gymnastics Badminton Bowling Curling|1897,2,4Paidyng,p'eːdajŋg|1200,2,4Paddeeng,p'adiːŋg|1162,2,4Palling,p'aliŋg|147,0,4Pauling,p'awliŋg
food|13281|500|4 Dumpling Macaroni Pickle Toast Popcorn Sandwich|1897,2,4Pawr2hor,p'awrhor|1525,2,4Pooghoor2hor,p'uːxuːrhor|1208,2,4Poocoor,p'uːkuːr|500,0,4Popkorn,p'opkorn
drink|61667|500|4 Limoncello Smoothie Bitter Claret Lemonade Milkshake|1897,2,4Loomet,l'uːmət|1322,2,4Lemmet,l'emet|859,1,4Lemet,l'emet|500,0,4Lemmoneet,l'emoneːt
myth|54553|100|4 Goldilocks Phoenix Minotaur Centaur Cinderella Leprechaun|1777,3,4Shend,ʃ'end|1436,1,4Sind,s'ind|752,1,4Sindira,s'indira|100,0,4Sinterela,s'interela
animal|39904|200|1 Badger Panda Wombat Squirrel Buffalo Kangaroo|1995,2,4Ben1sl2eg,b'ensləg|1430,2,4Ben1slle 2Heegheg,b'ensləl h'iːxəg|877,1,4Benta1slol,b'əntaslol|200,0,4Panta,p'anta
sea|29232|100|5 Octopus Swordfish Stingray Starfish Plankton Haddock|1897,2,4Ais2hor,'eːshor|1538,2,4Asogh 2Hore,'aːsoːx h'oːr|1241,2,4Attok,'atoːk|158,0,4Hattok,h'atok
country|23175|300|4 Madagascar Tanzania Guatemala Iceland Brazil Indonesia|1897,2,4Praisile,pr'eːsajl|1207,2,4Prasseel,pr'asiːl|1162,2,4Prassill,pr'asil|300,0,4Prassil,pr'asil
music|58311|500|2 Trumpet Tambourine Bagpipes Piano Piccolo Harpsichord|2009,3,4Pac3rand,p'akrand|1705,3,4Pakthess 3Grand,p'akθes gr'aːnd|1296,2,4Pakpess,p'akpes|500,0,4Pakpipes,p'akpipes
tool|67393|100|2 Screwdriver Chisel Hosepipe Compost Broomstick Trowel|1897,2,4Roosep,r'uːsəp|1370,2,4Rossep,r'osəp|684,1,4Osajp,'osajp|100,0,4Hossepaip,h'osepajp
kitchen|61667|100|4 Spatula Corkscrew Cutlery Saucepan Kettle Colander|1418,2,4Tset1rer,ts'etrə|1032,1,4Četlo1kra,tʃ'etlokra|739,1,4Ketalo 1Krera,k'etalo kr'era|100,0,4Kettel,k'etəl
sky|54553|300|3 Comet Tornado Moonlight Mercury Meteor Hailstone|1909,3,4Meet1er,m'iːtər|1625,1,4Merž1er,m'erʒər|1187,1,4Merži1krera,m'erʒikrera|300,0,4Merkuri,m'erkuri
fruit|61667|200|0 Lemon Nectarine Cranberry Clementine Coconut Strawberry|1897,2,4Leener,l'iːnə|1366,2,4Lenner,l'enə|659,1,4Lemono,l'emono|200,0,4Lemmon,l'emon
toy|54553|100|5 Rattle Hopscotch Trampoline Scrabble Roundabout Teddy|1436,1,4Stat,st'at|745,1,4Stati,st'ati|718,1,4Teti,t'eti|100,0,4Tetti,t'eti
wear|33667|300|0 Jumper Moccasin Tracksuit Bonnet Leggings Slippers|1897,2,4Cawfer,k'awfər|1538,2,4Coofer,k'uːfər|1223,2,4Cupper,k'uper|300,0,4Gumper,g'umper
city|58311|200|0 Singapore Paris Istanbul Helsinki London Stockholm|1851,3,4Sanjer,s'andʒər|1358,2,4Sangor,s'aŋgor|762,1,4Singor,s'iŋgor|200,0,4Singapoor,s'iŋgapoːr
animal|39904|400|5 Crocodile Panther Donkey Meerkat Alligator Monkey|1897,2,4Moolser,m'uːlsə|1331,2,4Molse,m'oːlse|767,1,4Monče,m'ontʃe|400,0,4Monkee,m'oŋkeː
house|67393|400|2 Mattress Television Wardrobe Doorbell Candlestick Letterbox|1897,2,4Ardyr2eg,'ardajrəg|1426,2,4Ardeerer 2Heegheg,'ardiːrə h'iːxəg|1355,2,4Artre,'artre|400,0,4Vartroop,w'artroːp
sport|60660|300|5 Badminton Volleyball Triathlon Gymnastics Curling Snooker|1708,3,4Nusr1er,n'usrer|1128,1,4Nučre1kra,n'utʃrekra|767,1,4Nučer,n'utʃer|300,0,4Snuuker,sn'uːker
tool|58311|300|5 Screwdriver Trowel Hosepipe Spanner Sandpaper Broomstick|1999,3,4Rong1f,r'oːŋf|1476,2,4Rung1fer,r'uŋfə|988,1,4Gruntig1zervi,gr'untigzərvi|300,0,4Pruuntik,pr'uːntik
ride|23175|300|3 Tram Scooter Dinghy Tractor Pushchair Rocket|1897,2,4Dyrter2heg,d'ajrtərhəg|1401,2,4Deerter 2Heegheg,d'iːrtər h'iːxəg|1233,2,4Deeraftor 2Heekeg,d'iːraftor h'iːkeg|300,0,4Traktor,tr'aktor
food|58311|200|1 Toast Meatball Kebab Casserole Mustard Spaghetti|1956,3,4Biz3rend,b'izrənd|1711,3,4Bispeelm 3Grand,b'ispiːlm gr'aːnd|1296,2,4Bispall,b'ispal|200,0,4Miitpal,m'iːtpal
job|60660|500|0 Optician Fisherman Postman Electrician Carpenter Policeman|1999,3,4Obbon,'obən|1801,3,4Obna,'obna|836,1,4Optan,'optan|500,0,4Optisjan,'optisjan
myth|58311|400|4 Vampire Werewolf Centaur Leprechaun Minotaur Cinderella|1999,3,4Mund,m'und|1564,2,4Moner1er,m'oːnərə|1124,1,4Monor 1Zevi,m'onor z'əvi|400,0,4Minnotoor,m'inotoːr
fruit|58311|200|0 Cherry Pineapple Apricot Pomegranate Strawberry Mandarin|1999,3,4Tare,t'aːr|1688,3,4Tarre,t'are|1366,2,4Terrer,t'erə|200,0,4Terri,t'eri
wear|61667|300|5 Kimono Necktie Balaclava Garters Mittens Cardigan|1897,2,4Geerton,g'iːrtən|1366,2,4Cratton,kr'atən|1124,1,4Kratan,kr'atan|300,0,4Kartigan,k'artigan
kitchen|54631|200|4 Dishwasher Colander Saucepan Tablecloth Saucer Casserole|1908,2,4Hoosr2or,h'uːsror|1538,2,4Hosair 2Hore,h'oːseːr h'oːr|1366,2,4Hossair,h'oseːr|200,0,4Sooser,s'oːser
drink|58311|500|4 Champagne Limoncello Tequila Cordial Cocoa Espresso|1999,3,4Cuff1er,k'ufər|1366,2,4Cuffe1crer,k'ufəkrə|1064,1,4Kopu1krera,k'opukrera|500,0,4Kokkoo,k'okoː
bird|39904|200|3 Sparrow Budgerigar Woodpecker Pelican Nightingale Penguin|1449,2,4Pil1crer,p'ilkrə|1276,2,4Pellan1cra,p'elaŋkra|676,1,4Pelan 1Krera,p'elan kr'era|200,0,4Pellikan,p'elikan
tool|33667|200|5 Compost Chisel Trowel Ladder Screwdriver Flowerpot|1897,2,4Braifess,br'eːfəs|1282,2,4Braffoss,br'afos|1128,1,4Brejrpot,br'əjrpot|200,0,4Vlaverpot,vl'awerpot
ride|23175|300|4 Gondola Ambulance Caravan Minibus Canoe Stagecoach|1897,2,4Haimer,h'eːmə|1366,2,4Hammer,h'amə|661,1,4Hamu,x'amu|300,0,4Kannoo,k'anoː
veg|67393|500|0 Pumpkin Mushroom Onion Cauliflower Pepper Broccoli|1897,2,4Poondon,p'uːndən|1366,2,4Puntson,p'untsən|1355,2,4Puntsin,p'untsin|500,0,4Punkin,p'uŋkin
sweet|60660|100|2 Cupcake Caramel Custard Profiterole Lollipop Pavlova|1909,3,4Cho1sol,x'oːsoːl|1708,3,4Cho1sloll,x'oslol|860,1,4Hostart 1Slol,x'ostart sl'ol|100,0,4Kustart,k'ustart
job|39904|400|4 Postman Conductor Blacksmith Bricklayer Milkman Policeman|1897,2,4Mool1slle,m'uːlsləl|1337,2,4Mol1sloll,m'oːlslol|773,1,4Milman1slol,m'ilmanslol|400,0,4Milman,m'ilman
food|13281|400|2 Mustard Meatball Mayonnaise Crumpet Hamburger Macaroni|1897,2,4Meers2or,m'iːrsor|1379,2,4Merres2hor,m'erəshor|1205,2,4Menness 2Hore,m'enes h'oːr|400,0,4Meenees,m'eːneːs
sport|29232|500|2 Darts Triathlon Marathon Karate Wrestling Baseball|1897,2,4Mairend,m'eːrənd|1203,2,4Marrund,m'arund|843,1,4Marun,m'arun|500,0,4Marrason,m'arason
sea|54631|400|3 Submarine Starfish Jellyfish Stingray Barracuda Dolphin|2023,2,4Shi1nger,ʃ'iŋgə|1309,2,4Stin1cra,st'iŋkra|854,1,4Stingre1krera,st'iŋgrekrera|400,0,4Stingree,st'iŋgreː
animal|61667|300|5 Leopard Platypus Hamster Porcupine Crocodile Buffalo|1897,2,4Gaw1sle,g'awsəl|1366,2,4Bu1slle,b'usləl|786,1,4Buvlo 1Slol,b'uvlo sl'ol|300,0,4Puvalo,p'uvalo
music|67393|500|5 Mandolin Bassoon Glockenspiel Didgeridoo Piano Tambourine|1881,2,4Fann2or,f'anor|1412,2,4Fampon,f'ampən|995,1,4Tampajn,t'ampajn|500,0,4Tampaurain,t'ampawrajn
drink|58311|400|5 Coffee Cordial Absinthe Brandy Espresso Burgundy|1851,3,4Rose1crem,r'oːsəkrəm|1366,2,4Rosse1crer,r'osəkrə|1124,1,4Bruži 1Krera,br'uʒi kr'era|400,0,4Purgunti,p'urgunti
country|61667|500|1 Indonesia Bulgaria Mongolia Scotland Argentina Madagascar|1897,2,4Pawser,p'awsə|1356,2,4Poosa,p'uːsa|1322,2,4Pulla,p'ula|500,0,4Pulgarja,p'ulgarja
toy|54631|100|2 Football Roundabout Dollhouse Rattle Dominoes Monopoly|1897,2,4Trawl1crer,tr'awlkrə|1309,2,4Trullis1cra,tr'uliskra|1013,1,4Trulajs1krera,tr'ulajskrera|100,0,4Tolhaus,t'olhaws
town|67393|200|0 Oxford Birmingham Middlesbrough Bournemouth Sunderland Manchester|1897,2,4Okfoolt,'okfuːlt|1385,2,4Okfolt,'okfoːlt|1355,2,4Okfort,'okfort|200,0,4Ogvort,'ogvort
ride|58311|500|4 Aeroplane Motorbike Caravan Hovercraft Rocket Stagecoach|1914,3,4Roz3rend,r'oːzrənd|1538,2,4Ros1le,r'oːsəl|1170,1,4Roš1lol,r'oʃlol|500,0,4Rokket,r'oket
bird|54631|100|3 Flamingo Turkey Kingfisher Sparrow Budgerigar Albatross|1897,2,4Stailer,st'eːlə|1366,2,4Staller,st'alə|646,1,4Stalaj,st'alaj|100,0,4Sparrau,sp'araw
veg|54553|500|1 Cauliflower Spinach Pumpkin Turnip Parsnip Asparagus|1777,3,4Shend,ʃ'end|1766,3,4Skend,sk'end|718,1,4Spinat,sp'inat|500,0,4Spinnat,sp'inat
sea|58311|300|0 Oyster Octopus Swordfish Plankton Dolphin Lobster|1881,3,4Osl2or,'oslor|1429,2,4Ostle 2Hore,'ostəl h'oːr|794,1,4Ojstal,'ojstal|300,0,4Oister,'ojster
wear|33667|100|5 Bonnet Balaclava Cardigan Garters Trousers Dungarees|1897,2,4Roosess,r'uːsəs|1260,2,4Rottiss,r'otis|767,1,4Duržis,d'urʒis|145,0,4Tungariis,t'uŋgariːs
kitchen|54631|400|4 Colander Cutlery Teapot Corkscrew Cupboard Casserole|1366,2,4Coprend,k'oprənd|1309,2,4Coprut,k'oprut|663,1,4Kopurt,k'opurt|400,0,4Kuppoort,k'upoːrt
animal|54553|300|3 Badger Panther Rabbit Kangaroo Monkey Panda|1851,3,4Tangew1f,t'aŋgəwf|1119,1,4Tangau1vi,t'aŋgawvi|742,1,4Kangu 1Zervi,k'aŋgu z'ərvi|300,0,4Kangaruu,k'aŋgaruː
house|60660|300|1 Wardrobe Radiator Chandelier Letterbox Mirror Staircase|1851,3,4Ranger,r'aŋgər|1727,3,4Rangor,r'aŋgor|535,0,4Ratjor,r'atjor|300,0,4Ratjator,r'atjator
drink|39904|500|4 Coffee Absinthe Buttermilk Espresso Claret Burgundy|1897,2,4Gails2or,g'eːlsor|1430,2,4Galless 2Hore,g'aləs h'oːr|1338,2,4Gallaress,g'alares|500,0,4Klarret,kl'aret
sweet|54631|200|0 Marzipan Profiterole Marshmallow Custard Flapjack Shortbread|1366,2,4Marsed,m'arsəd|1323,2,4Marsad,m'arsad|623,0,4Marsan,m'arsan|200,0,4Marsipan,m'arsipan
tool|54553|400|5 Hacksaw Flowerpot Lantern Hammer Paintbrush Sandpaper|1851,3,4Samperd,s'ampərd|1746,3,4Sampird,s'ampird|703,0,4Samper,s'amper|400,0,4Sampaper,s'ampaper
food|58311|400|3 Macaroni Pancake Toast Spaghetti Sandwich Pickle|1999,3,4Steech,st'iːtʃ|1681,3,4Sticke,st'ike|817,1,4Stati,st'ati|400,0,4Spagheti,sp'agheti
sport|60660|100|4 Badminton Darts Gymnastics Marathon Basketball Baseball|1851,3,4Paster,p'astər|1708,3,4Pastall,p'astal|772,1,4Pastal,p'astal|100,0,4Pasketpal,p'asketpal
myth|61667|500|2 Bigfoot Goblin Goldilocks Dragon Pegasus Minotaur|1897,2,4Grooteks,gr'uːtəks|1366,2,4Grotteks,gr'otəks|814,1,4Gortoks,g'ortoks|500,0,4Goltiloks,g'oltiloks
fruit|67393|500|0 Blackcurrant Damson Clementine Pomegranate Banana Raspberry|1897,2,4Laigh2ond,l'eːxond|1415,2,4Laghent 2Knond,l'axənt kn'ond|1355,2,4Plackant,pl'akant|500,0,4Plakkurant,pl'akurant
sea|29232|100|0 Barracuda Mackerel Lighthouse Lobster Barnacle Plankton|1366,2,4Braf1rer,br'afrə|1171,2,4Pracka1cra,pr'akakra|742,1,4Parka 1Krera,p'arka kr'era|158,0,4Parrakuta,p'arakuta
bug|29232|100|4 Dragonfly Centipede Caterpillar Grasshopper Maggot Butterfly|1897,2,4Maifess,m'eːfəs|1366,2,4Maffess,m'afəs|1188,2,4Mappot,m'apot|158,0,4Magot,m'agot
ride|13281|300|1 Catamaran Scooter Aeroplane Canoe Helicopter Ambulance|2023,2,4Shawsr2eg,ʃ'awsrəg|1550,2,4Scooser2heg,sk'uːsərhəg|1266,2,4Scutter 2Heekeg,sk'uter h'iːkeg|300,0,4Skuuter,sk'uːter
bird|58311|200|3 Budgerigar Cormorant Albatross Cuckoo Flamingo Penguin|1903,3,4Cop2nond,k'oːpnond|1445,2,4Copper 2Knond,k'opə kn'ond|1296,2,4Coppu,k'opu|200,0,4Kukkuu,k'ukuː
music|39904|100|1 Trombone Banjo Harmonica Clarinet Accordion Trumpet|1753,2,4Tsang2or,ts'aŋgor|1339,2,4Tsanga 2Hore,ts'aŋgaː h'oːr|1276,2,4Tanga,t'aŋgaː|100,0,4Pango,p'aŋgo
sweet|67393|400|5 Sorbet Tiramisu Marzipan Biscuit Shortbread Meringue|1897,2,4Meer1crer,m'iːrkrə|1366,2,4Merge1crer,m'ergəkrə|1050,1,4Mergu1krera,m'ergukrera|400,0,4Merringuu,m'eriŋguː
tool|23175|300|4 Screwdriver Lawnmower Flowerpot Spanner Lantern Ladder|1366,2,4San1slle,s'ansləl|1086,1,4Zanter1slol,z'anterslol|706,1,4Zantern 1Slol,z'antern sl'ol|300,0,4Lantern,l'antern
food|60660|100|3 Hamburger Casserole Spaghetti Ketchup Risotto Kebab|1909,3,4Saikep,s'eːkəp|1708,3,4Seckup,s'ekup|767,1,4Četup,tʃ'etup|100,0,4Kettup,k'etup
job|58311|100|5 Electrician Postman Conductor Optician Gardener Policeman|1909,3,4Bool2end,b'uːlənd|1581,2,4Pole2nond,p'oːlənond|873,1,4Polan,p'olan|100,0,4Polliseman,p'oliseman
sport|54553|200|1 Cricket Croquet Hockey Tennis Badminton Wrestling|2012,3,4Grathes3olm,gr'aːθəsolm|1712,3,4Grasset,gr'aset|775,1,4Grasjet,gr'asjet|200,0,4Krokvet,kr'okwet
sky|67393|100|2 Hurricane Asteroid Hailstone Neptune Saturn Sunshine|1897,2,4Leeson,l'iːsən|1366,2,4Lesson,l'esən|712,1,4Elsun,'elsun|100,0,4Heeltoon,h'eːltoːn
bug|39904|500|5 Scorpion Caterpillar Ladybird Grasshopper Millipede Woodlouse|1542,2,4Uss1er,'usə|1276,2,4Utla1fy,'utlafi|1050,1,4Utlaj1zervi,'utlajzərvi|500,0,4Uutlaus,'uːtlaws
house|29232|400|4 Radiator Doorbell Pillow Letterbox Doormat Mattress|1897,2,4Trawmeff,tr'awməf|1282,2,4Trummaff,tr'umaf|1171,2,4Trummat,tr'umat|400,0,4Tuurmat,t'uːrmat
ride|54631|400|0 Stagecoach Tractor Canoe Scooter Balloon Catamaran|1366,2,4Sanget,s'aŋgət|1309,2,4Staggot,st'agot|630,1,4Stagot,st'agot|400,0,4Stagekoot,st'agekoːt
fruit|61667|400|3 Mandarin Lemon Damson Clementine Cranberry Tangerine|1897,2,4Knyrn2or,kn'ajrnor|1371,2,4Kneerton 2Hore,kn'iːrtən h'oːr|698,1,4Krerajn,kr'erajn|400,0,4Klemmentain,kl'ementajn
toy|39904|100|5 Trampoline Boomerang Conkers Marbles Puppet Backgammon|1366,2,4Pagmer,p'agmə|1012,1,4Pagmo,p'agmo|630,1,4Pagamono,p'agamono|100,0,4Pagamon,p'agamon
tool|33667|200|0 Ladder Broomstick Tarpaulin Lawnmower Screwdriver Sandpaper|1897,2,4Laisyl2hor,l'eːsajlhor|1306,2,4Lasseel 2Hore,l'asiːl h'oːr|767,1,4Lačer,l'atʃer|200,0,4Latter,l'ater
wear|33667|100|2 Raincoat Balaclava Waistcoat Moccasin Slippers Trousers|2023,2,4Esheff,'eʃəf|1282,2,4Escuff,'eskuf|1201,2,4Escot,'eskot|145,0,4Veeskoot,w'eːskoːt
sweet|54631|200|2 Custard Toffee Cupcake Biscuit Marshmallow Gingerbread|1678,2,4Cuf1lel2heg,k'ufləlhəg|1360,2,4Cuf1loll,k'uflol|767,1,4Kupšek 1Slol,k'upʃek sl'ol|200,0,4Kupkeek,k'upkeːk
drink|58311|200|2 Sherry Milkshake Tequila Claret Absinthe Cappuccino|1999,3,4Thess1er,θ'esər|1376,2,4Tets1rer,t'etsrə|861,1,4Tečja 1Krera,t'etʃja kr'era|200,0,4Tekvila,t'ekwila
flower|23175|300|3 Foxglove Dandelion Snowdrop Gardenia Hydrangea Marigold|1897,2,4Goor2eg,g'uːrəg|1403,2,4Gorre2higheg,g'orəhixəg|1207,2,4Gorra 2Heekeg,g'ora h'iːkeg|300,0,4Gartenja,g'artenja
sky|58311|400|1 Saturn Thunder Asteroid Jupiter Sunshine Starlight|1999,3,4Sur1s,s'urs|1366,2,4Surtair1ser,s'urteːrsə|1200,1,4Sunter1zi,s'unterzi|400,0,4Sunter,s'unter
job|13281|100|4 Librarian Optician Gardener Carpenter Pirate Detective|1366,2,4Tril1dle,tr'ildəl|1124,1,4Pri1lol,pr'ilol|820,1,4Piret1lol,p'iretlol|130,0,4Pirreet,p'ireːt
bug|39904|100|5 Maggot Grasshopper Scorpion Caterpillar Millipede Mosquito|1897,2,4Mawcher,m'awxə|1299,2,4Mugho,m'uxo|767,1,4Močjo,m'otʃjo|100,0,4Moskvito,m'oskwito
kitchen|58311|500|4 Cupboard Corkscrew Toaster Dishwasher Tablecloth Chopsticks|1999,3,4Tare,t'aːr|1694,3,4Tarre,t'are|1360,2,4Taprosy,t'aprosi|500,0,4Tapleklos,t'apleklos
fruit|39904|100|2 Strawberry Nectarine Satsuma Apricot Blackcurrant Gooseberry|1897,2,4Saider,s'eːdə|1366,2,4Sadder,s'adə|647,1,4Zada,z'ada|100,0,4Sattuma,s'atuma
toy|33667|400|1 Dominoes Chess Marbles Scrabble Boomerang Tiddlywinks|1366,2,4Tse1srer,ts'esrə|1201,2,4Te1sry,t'esri|999,1,4Te1zervi,t'ezərvi|400,0,4Tes,t'es
house|61667|500|4 Letterbox Pillow Carpet Armchair Staircase Television|1515,2,4Stalm1er,st'almə|1213,1,4Stalče1zi,st'altʃezi|771,1,4Stalčes 1Zervi,st'altʃes z'ərvi|500,0,4Steerkees,st'eːrkeːs
music|13281|100|4 Trombone Mandolin Clarinet Harpsichord Cornet Saxophone|1897,2,4Croon1er,kr'uːnə|1366,2,4Cronned1eerer,kr'onədiːrə|1124,1,4Kronet1ra,kr'onetra|130,0,4Kornet,k'ornet
drink|23175|300|2 Absinthe Tequila Brandy Champagne Burgundy Cappuccino|1897,2,4Plai2nond,pl'eːnond|1366,2,4Plammer 2Knond,pl'amə kn'ond|1280,2,4Plammepy 2Knond,pl'amepi kn'ond|300,0,4Pranti,pr'anti
animal|54553|300|0 Antelope Monkey Platypus Hamster Panther Crocodile|1851,3,4Pandep,p'aːndəp|1763,3,4Pandop,p'aːndop|718,1,4Antelop,'antelop|300,0,4Anteloop,'anteloːp
sweet|60660|100|4 Nougat Biscuit Profiterole Shortbread Chocolate Doughnut|1747,3,4Tothess,t'oθes|767,1,4Točet,t'otʃet|718,1,4Toket,t'oket|100,0,4Tokkoleet,t'okoleːt
bird|23175|100|3 Flamingo Canary Toucan Parrot Sparrow Blackbird|1532,2,4Tsar2nond,ts'arnond|1297,2,4Tsarty 2Knond,ts'arti kn'ond|1162,2,4Tallot,t'alot|147,0,4Parrot,p'arot
town|60660|300|3 Swansea Bournemouth Birmingham Cambridge Blackpool Canterbury|1909,3,4Chame1ter,x'aːmətər|1708,3,4Champrit1er,x'ampriter|998,1,4Hamprid 1Krera,x'amprid kr'era|300,0,4Kamprid,k'amprid
city|54631|300|1 Paris Istanbul Budapest Singapore Berlin Barcelona|1366,2,4Bisple,b'ispəl|1309,2,4Bispull,b'ispul|671,1,4Bispampul,b'ispampul|300,0,4Istampul,'istampul
sport|54631|100|0 Volleyball Hockey Triathlon Fencing Baseball Football|1897,2,4Fooltle,f'uːltəl|1359,2,4Foltall,f'oːltal|630,1,4Volal,v'olal|100,0,4Volleepal,v'oleːpal
flower|39904|400|3 Marigold Carnation Daffodil Dandelion Begonia Geranium|1897,2,4Gain2hor,g'eːnhor|1538,2,4Ganon 2Hore,g'aːnoːn h'oːr|1282,2,4Tsannon,ts'anon|400,0,4Tanteljon,t'anteljon
house|23175|300|3 Television Mattress Curtain Cushion Bookcase Chandelier|1897,2,4Cawsn2or,k'awsnor|1510,2,4Cusseln2or,k'usəlnor|1211,2,4Cussoln,k'usoln|300,0,4Kusjon,k'usjon
fruit|58311|400|3 Raspberry Coconut Tangerine Avocado Cranberry Apricot|1909,3,4Ache2heed,'aːtʃəhiːd|1639,3,4Afke2heg,'afkeheg|1366,2,4Affecker,'afəkə|400,0,4Avokato,'avokato
ride|33667|100|0 Gondola Stagecoach Caravan Tractor Aeroplane Hovercraft|1897,2,4Grooser,gr'uːsə|1282,2,4Grossy,gr'osi|1124,1,4Grota,gr'ota|145,0,4Gontola,g'ontola
veg|33667|200|5 Artichoke Carrot Turnip Asparagus Courgette Mushroom|1446,2,4Mur1crer,m'urkrə|1254,2,4Mucrun1cra,m'ukruŋkra|906,1,4Musrun1krera,m'usruŋkrera|200,0,4Musruum,m'usruːm
music|54631|500|2 Bagpipes Cornet Harmonica Trombone Trumpet Clarinet|1897,2,4Rainer,r'eːnə|1366,2,4Ranner,r'anə|788,1,4Arna,'arna|500,0,4Harmonika,h'armonika
sweet|29232|200|5 Custard Crumble Shortbread Profiterole Meringue Brownie|1897,2,4Brey,br'iː|1171,2,4Bray,br'eː|658,1,4Prajni,pr'ajni|200,0,4Praunii,pr'awniː
kitchen|67393|300|0 Toaster Colander Teaspoon Microwave Saucepan Corkscrew|1897,2,4Gaw1sle,g'awsəl|1366,2,4To1slle,t'osləl|770,1,4Tostal 1Slol,t'ostal sl'ol|300,0,4Tooster,t'oːster
bug|60660|500|4 Maggot Scorpion Cricket Millipede Ladybird Termite|1851,3,4Lacret,l'akrət|1124,1,4Lakrit,l'akrit|775,1,4Lakipirt,l'akipirt|500,0,4Lattipirt,l'atipirt
sport|54553|400|3 Surfing Wrestling Curling Rugby Cricket Hockey|1868,3,4Nuck 3Sholm,n'uk ʃ'oːlm|1712,3,4Nuck,n'uk|753,1,4Nukpi,n'ukpi|400,0,4Rukpi,r'ukpi
sky|58311|500|2 Mercury Thunder Tornado Satellite Hurricane Starlight|1916,3,4Greun2eg,gr'øːnəg|1538,2,4Groner 2Heegheg,gr'oːnə h'iːxəg|1124,1,4Grono,gr'ono|500,0,4Tornato,t'ornato
food|33667|100|3 Ketchup Pickle Sandwich Dumpling Noodles Pancake|1897,2,4Tsundyng,ts'undajŋg|1282,2,4Tsundeeng,ts'undiːŋg|1254,2,4Tundeeng,t'undiːŋg|145,0,4Tumpling,t'umpliŋg
town|67393|100|3 Peterborough Brighton Edinburgh Aberdeen Canterbury Bournemouth|1366,2,4Apton,'aptən|684,1,4Aptin,'aptin|324,0,4Aptiin,'aptiːn|100,0,4Appertiin,'apertiːn
drink|58311|200|2 Cider Limoncello Absinthe Squash Champagne Cappuccino|1366,2,4Apsess,'apsəs|1296,2,4Apsiss,'apsis|280,0,4Apsiis,'apsiːs|200,0,4Apsins,'apsins
wear|54553|100|2 Corset Bikini Moccasin Balaclava Necktie Trousers|1909,3,4Noos1er,n'uːsər|1079,1,4Nučin1kra,n'utʃiŋkra|767,1,4Nučin,n'utʃin|100,0,4Mokkasin,m'okasin
job|39904|100|1 Optician Fisherman Electrician Detective Librarian Magician|1897,2,4Fyson,f'ajsən|1366,2,4Fisson,f'isən|645,1,4Vizan,v'izan|100,0,4Visserman,v'iserman
city|39904|200|1 Jakarta Nairobi Venice Madrid Barcelona Copenhagen|1810,2,4Rer1sl2or,r'erslor|1276,2,4Rer1sloll,r'erslol|882,1,4Rerpi 1Slol,r'erpi sl'ol|200,0,4Neeropi,n'eːropi
sea|61667|500|5 Mackerel Barracuda Plankton Submarine Barnacle Mermaid|1897,2,4Meert2or,m'iːrtor|1737,2,4Mairet2hor,m'eːrəthor|1380,2,4Merret,m'erət|500,0,4Mermeet,m'ermeːt
bug|67393|500|0 Spider Caterpillar Termite Dragonfly Tarantula Mosquito|1897,2,4Spighter,sp'ajtər|1538,2,4Speeter,sp'iːtər|684,1,4Spiter,sp'iter|500,0,4Spitter,sp'iter
ride|33667|300|5 Aeroplane Minibus Helicopter Steamboat Tram Motorbike|1366,2,4Mukpegh,m'ukpəx|1234,2,4Mukpack,m'ukpak|682,1,4Motpajk,m'otpajk|300,0,4Mottorpaik,m'otorpajk
myth|33667|200|3 Unicorn Pegasus Minotaur Bigfoot Werewolf Cinderella|1897,2,4Pawt1fer,p'awtfə|1282,2,4Pooghoot1fy,p'uːxuːtfi|1049,1,4Pigvud1zervi,p'igvudzərvi|200,0,4Pigvuut,p'igvuːt
veg|67393|200|2 Pumpkin Parsnip Beetroot Turnip Asparagus Courgette|1887,2,4Pidd2or,p'idor|1436,2,4Pitrild 2Hore,p'itrild h'oːr|1366,2,4Pitret,p'itrət|200,0,4Piitruut,p'iːtruːt
flower|13281|300|5 Sunflower Dandelion Pansy Cornflower Geranium Snowdrop|1532,2,4Smas2nond,sm'asnond|1282,2,4Smasroff 2Knond,sm'asrof kn'ond|803,1,4Smajtrop,sm'ajtrop|300,0,4Snautrop,sn'awtrop
drink|13281|500|1 Claret Vodka Smoothie Tequila Cordial Cocoa|2009,2,4Foolt1r2or,f'uːltror|1366,2,4Folt1rere2hor,f'oːltrərəhor|1222,2,4Folt1rera,f'oːltrera|500,0,4Votka,v'otka
sport|33667|100|1 Triathlon Darts Surfing Gymnastics Volleyball Netball|1897,2,4Tsailess,ts'eːləs|1366,2,4Tsalless,ts'aləs|1201,2,4Tallot,t'alot|145,0,4Tart,t'art
food|58311|400|0 Noodles Omelette Mustard Risotto Mayonnaise Burrito|1851,3,4Nutlest,n'utləst|1680,3,4Nutlist,n'utlist|762,1,4Nutles,n'utles|400,0,4Nuutles,n'uːtles
kitchen|61667|400|3 Napkin Corkscrew Teapot Teacup Wok Toaster|1897,2,4Tykeff,t'ajkəf|1366,2,4Tickeff,t'ikəf|1322,2,4Tickup,t'ikup|400,0,4Tiikup,t'iːkup
fruit|58311|500|3 Mandarin Pomegranate Clementine Tangerine Nectarine Cranberry|1718,3,4Sengoo,s'eŋguː|1376,2,4Sangon,s'aŋgən|1296,2,4Tangaran,t'aŋgaran|500,0,4Tangerain,t'aŋgerajn
city|23175|100|4 Copenhagen Helsinki Havana Paris Madrid Amsterdam|1366,2,4Mas1lle,m'asləl|1282,2,4Mafris1loll,m'afrislol|1091,1,4Matrit1lol,m'atritlol|147,0,4Matrit,m'atrit
bird|13281|200|4 Flamingo Budgerigar Partridge Cormorant Vulture Ostrich|1897,2,4Flusrawr,fl'usrawr|1221,2,4Flutroor,fl'utruːr|1124,1,4Vlutur,vl'utur|200,0,4Vultuur,v'ultuːr
ride|39904|400|5 Stagecoach Scooter Rocket Catamaran Hovercraft Helicopter|1897,2,4Reekt2or,r'iːktor|1341,2,4Reckairt 2Hore,r'ekeːrt h'oːr|1124,1,4Reger,r'egər|400,0,4Hellikopter,h'elikopter
house|33667|200|0 Candlestick Lampshade Bathtub Bannister Television Carpet|1897,2,4Gain2hor,g'eːnhor|1418,2,4Gannegh 2Hore,g'anəx h'oːr|1266,2,4Gannotick 2Hore,g'anoːtik h'oːr|200,0,4Kanlestik,k'anlestik
sea|23175|500|0 Narwhal Sardine Haddock Anchor Seahorse Dolphin|1897,2,4Knaille,kn'eːləl|1216,2,4Knallall,kn'alal|1162,2,4Narrall,n'aral|500,0,4Narval,n'arwal
wear|58311|500|0 Trousers Cardigan Sandals Tracksuit Moccasin Garters|1851,3,4Tras2mend,tr'aːsmənd|1639,3,4Tras2nond,tr'aːsnond|1296,2,4Trassers,tr'asers|500,0,4Trausers,tr'awsers
animal|54631|200|0 Camel Crocodile Armadillo Chipmunk Badger Hamster|1515,2,4Cham1fer,x'amfə|1309,2,4Chammel1fy,x'amelfi|691,1,4Hamvel 1Zervi,x'amwel z'ərvi|200,0,4Kammel,k'amel
veg|61667|300|4 Cucumber Asparagus Cauliflower Radish Carrot Turnip|1897,2,4Tailet,t'eːlət|1366,2,4Tallet,t'alət|668,1,4Talot,t'alot|300,0,4Karrot,k'arot
town|67393|500|1 Nottingham Edinburgh Canterbury Manchester Sunderland Peterborough|1366,2,4Etser,'etsə|1354,1,4Edži,'edʒi|718,1,4Etindurgi,'etindurgi|500,0,4Ettimpurg,'etimpurg
food|60660|200|5 Noodles Hamburger Risotto Omelette Meatball Mustard|1909,3,4Moo1sol,m'uːsoːl|1708,3,4Mu1sloll,m'uslol|1093,1,4Mustar1slol,m'ustarslol|200,0,4Mustart,m'ustart
flower|29232|500|0 Begonia Daffodil Foxglove Snowdrop Sunflower Cornflower|2023,2,4Pawsh1r2or,p'awʃror|1306,2,4Poos1cra 2Hore,p'uːskra h'oːr|1071,1,4Pežja1kra,p'eʒjakra|500,0,4Pegonja,p'egonja
music|23175|100|5 Harpsichord Clarinet Tambourine Piano Glockenspiel Bassoon|1897,2,4Paisn2or,p'eːsnor|1531,2,4Passeln2or,p'asəlnor|1210,2,4Passoln,p'asoln|147,0,4Passuun,p'asuːn
fruit|61667|300|3 Coconut Pomegranate Gooseberry Mandarin Nectarine Blackcurrant|1897,2,4Hail1crer,h'eːlkrə|1366,2,4Channen1crer,x'anəŋkrə|1039,1,4Hanin1krera,x'aniŋkrera|300,0,4Mantarin,m'antarin
ride|23175|100|1 Ambulance Caravan Catamaran Pushchair Steamboat Hovercraft|1897,2,4Kaised,k'eːsəd|1217,2,4Cassad,k'asad|664,1,4Kazan,k'azan|147,0,4Karravan,k'aravan
job|29232|500|3 Blacksmith Astronaut Optician Postman Plumber Policeman|1897,2,4Poos2end,p'uːsənd|1366,2,4Posse2nend,p'osənənd|1207,2,4Possan 2Knond,p'osan kn'ond|500,0,4Posman,p'osman
sky|23175|400|5 Satellite Eclipse Asteroid Hailstone Blizzard Galaxy|1897,2,4Gails1er,g'eːlsə|1366,2,4Gallese1ser,g'aləsəsə|1124,1,4Glasi 1Zevi,gl'asi z'əvi|400,0,4Gallaksi,g'alaksi
sweet|61667|300|3 Meringue Gingerbread Marmalade Pavlova Profiterole Shortbread|1897,2,4Taifer,t'eːfə|1366,2,4Taffer,t'afə|843,1,4Talva,t'alva|300,0,4Pavlova,p'avlova
myth|39904|500|0 Vampire Kraken Dragon Minotaur Medusa Gandalf|1693,2,4Bra1fl2eg,br'afləg|1317,2,4Bra1floll,br'aflol|934,1,4Varmir1slol,v'armirslol|500,0,4Vampair,v'ampajr
bird|13281|400|4 Albatross Woodpecker Turkey Pelican Chicken Flamingo|1897,2,4Tsysen2heg,ts'ajsənhəg|1456,2,4Tsissen2higheg,ts'isənhixəg|1175,2,4Tissen,t'isen|400,0,4Tikken,t'iken
country|67393|300|0 Colombia Portugal Tanzania Mongolia Indonesia Scotland|1897,2,4Groop1er,gr'uːpə|1366,2,4Groppe1ser,gr'opəsə|1088,1,4Gorpja 1Zervi,g'orpja z'ərvi|300,0,4Kollompja,k'olompja
flower|67393|100|5 Geranium Magnolia Primrose Dandelion Foxglove Pansy|1897,2,4Gai1lel2hor,g'eːləlhor|1366,2,4Pa1slle,p'asləl|1095,1,4Pasi1slol,p'asislol|100,0,4Pansi,p'ansi
music|67393|100|2 Saxophone Bassoon Harpsichord Didgeridoo Clarinet Harmonica|1897,2,4Roosert,r'uːsərt|1366,2,4Rassert,r'asərt|1124,1,4Rasort,r'asort|100,0,4Harsitort,h'arsitort
tool|54553|300|0 Tarpaulin Lantern Screwdriver Hammer Trowel Spanner|1909,3,4Trabon,tr'aːbən|1712,3,4Trabben,tr'aben|752,1,4Tarben,t'arbən|300,0,4Tarpoolin,t'arpoːlin
animal|61667|300|1 Crocodile Platypus Reindeer Meerkat Squirrel Cheetah|1897,2,4Keer2nond,k'iːrnond|1380,2,4Kairtess 2Knond,k'eːrtəs kn'ond|677,1,4Plertus,pl'ərtus|300,0,4Plattipus,pl'atipus
bug|67393|400|2 Hornet Caterpillar Termite Tarantula Butterfly Scorpion|1897,2,4Dyret,d'ajrət|1366,2,4Dirret,d'irət|712,1,4Dirajt,d'irajt|400,0,4Termait,t'ermajt
wear|33667|400|4 Trousers Mittens Dungarees Tracksuit Bikini Waistcoat|1706,2,4Piln2or,p'ilnor|1266,2,4Pilny 2Hore,p'ilni h'oːr|912,1,4Pični,p'itʃni|400,0,4Pikkini,p'ikini
fruit|23175|500|1 Pomegranate Raspberry Cranberry Tangerine Damson Avocado|1897,2,4Razbaw,r'azbaw|1292,2,4Razboo,r'azbuː|1162,2,4Raspery,r'asperi|500,0,4Rasperi,r'asperi
town|54631|100|2 Swansea Birmingham Sunderland Bristol Middlesbrough Manchester|1486,2,4Sol1crer,s'olkrə|1309,2,4Sunlan1cra,s'unlaŋkra|886,1,4Sunlan1krera,s'unlaŋkrera|100,0,4Sunterlant,s'unterlant
food|23175|100|5 Ketchup Dumpling Hamburger Pancake Sausage Kebab|1897,2,4Fyfeff,f'ajfəf|1282,2,4Feefaff,f'iːfaf|767,1,4Čepap,tʃ'epap|147,0,4Keppap,k'epap
house|23175|500|2 Television Umbrella Armchair Radiator Mattress Staircase|1897,2,4Airer,'eːrər|1162,2,4Arrer,'arer|683,1,4Arer,'arer|500,0,4Arteer,'arteːr
sweet|67393|100|5 Caramel Profiterole Lollipop Marshmallow Gingerbread Marmalade|1897,2,4Meert2or,m'iːrtor|1538,2,4Mairet 2Hore,m'eːrət h'oːr|1370,2,4Merret,m'erət|100,0,4Marmaleet,m'armaleːt
bird|61667|300|1 Albatross Toucan Cormorant Parrot Kingfisher Penguin|1897,2,4Tangoo2heg,t'aŋguːhəg|1524,2,4Tangow 2Heegheg,t'aŋgoː h'iːxəg|1350,2,4Tanganow,t'aŋganoː|300,0,4Taukan,t'awkan
sea|29232|500|5 Submarine Barracuda Barnacle Dolphin Jellyfish Lobster|1366,2,4Rot1fer,r'otfə|1237,2,4Rotti1rfy,r'otirfi|854,1,4Lopter1zervi,l'opterzərvi|500,0,4Lopter,l'opter
myth|58311|100|0 Phoenix Minotaur Gargoyle Werewolf Unicorn Rapunzel|1999,3,4Sung1er,s'uŋgər|1395,2,4Sun1crer,s'uŋkrə|869,1,4Suniks 1Krera,s'uniks kr'era|100,0,4Vooniks,v'oːniks
ride|58311|400|1 Helicopter Balloon Catamaran Gondola Stagecoach Ambulance|1909,3,4Tar2end,t'aːrənd|1639,3,4Talo2nond,t'aːloːnond|1335,2,4Tallom,t'aloːm|400,0,4Palluun,p'aluːn
`.trim().split('\n') };
})(typeof window !== 'undefined' ? window : globalThis);
