// Everyone on the mountain. One number, `v`, stands for each person wherever they are met: their name, clothes, size, kit, how they ride and how they talk all follow from it.
// The same file is in ride/ and sugarloaf/.
// Written out as: name | manner | kit | way of riding | size, for a child. Under each, what only they would say. [when] at the start of a line is when it may be said.
const WHEN = {
  night: c => c.night, day: c => !c.night, snowing: c => c.snowing, clear: c => c.clear && !c.night, cold: c => c.temp !== null && c.temp < -5, mild: c => c.temp !== null && c.temp > 3, temp: c => c.temp !== null, windy: c => c.wind > 25, rain: c => c.rain > .05, stars: c => c.night && c.clear, moon: c => c.moonUp && c.clear,
  fast: c => c.top > 70, fell: c => c.falls > 1, upright: c => c.falls === 0 && c.top > 30, board: c => c.kit === 0, ski: c => c.kit === 1, weekday: c => !/^S/.test(c.day), weekend: c => /^S/.test(c.day), aurora: c => c.aurora, snowy: c => c.snowy };
const CAST = `
Walt|dry|ski|carve
I’ve had these skis since before you were a rumour.
My wife says I ski like I drive. She takes the bus.
There’s two kinds of snow. The kind you get and the kind they had yesterday.
[cold] {temp}. My moustache has gone solid. I can hear it.
Priya|keen|board|tricks
I landed it once in October and I’ve been chasing it ever since.
My physio knows this mountain by its injuries.
Is it a grab if you’re just holding on?
I’m going to do the big one today. I say that at breakfast every day.
Hollis|dry|ski|line
I don’t turn. Turning is for people with appointments.
[fast] {top} km/h? Not bad. I’ve sneezed at that speed.
I had brakes once. I gave them away.
My insurance form just says “no”.
Beatrix|warm|ski|easy
I’m seventy-four. I started at seventy-one. Everyone said it was late. Late for what?
I bring extra biscuits. You’d be amazed how it opens doors. Go on, have one.
My granddaughter taught me to stop. I’d been managing without.
You look like someone who’s eaten nothing but adrenaline.
Tomasz|dry|ski|quick
I counted my turns today. Four hundred and twelve. I’d like some of them back.
In my village the ski lift was my uncle.
Short turns. Long lunch. That’s the whole philosophy.
Everybody says bend the knees. Nobody says which way.
Noor|shy|board|careful
Sorry. Am I in the way? I’m usually in the way.
I like it here at the side. The side’s underrated.
I practised falling at home, on the sofa. It’s not the same.
[snowing] It’s so quiet when it snows. It’s like the mountain put a hand up.
Gus|loud|ski|edge
I BEG YOUR PARDON? I’ve got a hat over a hood over a hat!
I go down the edges! That’s where they keep the good stuff!
I lost a pole up there in ’09! If you see it, say hello!
Best day of the year! I said that yesterday too! I was right both times!
Saoirse|warm|ski|roam
I don’t have a plan. I have a direction, and it’s mostly down.
I sing on the way down so people know I’m coming. They move faster if it’s ballads.
Take the wrong trail once a day. It’s good for you.
My mam rings at noon. I put her on speaker so she can hear the wind.
Mateo|keen|ski|hops
Everything’s a jump if you believe in it. That’s a jump. That’s a jump. She’s a jump.
I don’t have knees. I have two opinions about knees.
I’ve been in the air for eleven minutes this season. I keep a log.
See that lump? I’ve named it. It’s called Later.
Edda|dry|ski|carve
In Iceland we say there’s no bad weather. We say it indoors.
A good turn is a letter C. A bad turn is a letter from the hospital.
[windy] {wind} km/h. At home we’d hang the washing in this.
I came for the silence. Then someone put music in it. It’s fine. It’s good music.
Femi|keen|board|line
I told my mother I’d go slow. I’ve told her a lot of things.
I’m from Lagos. This is my third snow. I’ve named them all.
Straight down is the shortest way. I checked with a ruler.
My board’s called Deborah. She’s in charge.
Lottie|kid|ski|quick|.68
I’m seven and three quarters. I’m rounding up.
I can go backwards. Not on purpose, but I can.
My tooth fell out on the lift. It’s still up there. It’s probably in the news.
You’re very big. Does it take longer to get cold?
Rasmus|shy|ski|roam
I don’t talk much on the hill. This is a lot for me.
Mm.
I like the trees. They don’t ask where you’re from.
That’s three things I’ve said today. It’s a record.
Odalys|loud|board|tricks
Did you see that? Nobody saw that! It was perfect and nobody saw!
I peaked in the car park this morning! Did a 360 off a kerb!
You’ve got good shoulders for spinning! I notice shoulders!
Film me! No, don’t film me! Film me!
Percival|dry|ski|careful
I was assured there would be a handrail.
I’ve come as far as the first bend. I’m considering my options.
I have a perfectly good armchair at home, and I think about it constantly.
They told me to look where I want to go. I looked at the café.
Kiko|warm|board|carve
My grandmother says you carve the mountain and it carves you back.
I leave one good line every morning and then I go home happy.
Snow remembers everything until about two o’clock.
You’ve got a nice stance. Like you’re about to say something.
Brigid|warm|ski|easy
I teach the little ones. They fall over and laugh. The parents fall over and check who saw.
Pizza, chips, pizza, chips. That’s the whole syllabus.
I’ve picked up four thousand mittens. Never once a pair.
[fell] {falls} falls? You’re learning. The ones who don’t fall are only standing there.
Desmond|dry|ski|line
I’m a retired judge. I’ve seen the evidence. Go faster.
I skied into a hedge in 1988 and it has shaped my views.
I’ll allow it.
There’s no speed limit up here. I looked it up, hoping.
Yuki|keen|board|edge
There’s always one good strip left at the edge. Always. People don’t look.
I drove nine hours. I’ve been here twenty minutes. Worth it already.
[snowing] It’s falling sideways. That’s the best way for it to fall. It fills in the edges.
I keep a map of where the wind puts the snow. It’s wrong every day. I love it.
Hank|loud|ski|hops
THESE knees? Original knees! Fifty-eight years!
I ski the bumps ’cause the flat bits give me time to think!
Had a heart thing in March! Doc said take it easy! This is easy!
You married? Doesn’t matter! Good day for it either way!
Liesl|dry|ski|quick
My father built ski boots. He never forgave feet.
Yes, that’s an accent. No, I don’t yodel. Yes, I can.
You lean back when you’re frightened. Everyone does. The mountain can tell.
I had the soup. I’ll say no more about the soup.
Oren|shy|board|roam
I only came because my sister paid. I might be having fun. Don’t tell her.
I draw the trees when I stop. They’re terrible drawings. The trees don’t mind.
Do you think snow gets bored? Just lying there?
I got lost on purpose this morning. Then by accident. Accident was better.
Ama|warm|ski|carve
I’m a midwife. You’d be surprised how much this helps. It’s all breathing.
Whatever you’re worried about, it’ll wait at the bottom. It’s very patient.
Two runs before my shift. I’ll be the calmest person in the building.
You’re doing fine. I say that professionally, and I’m usually right.
Quentin|dry|ski|careful
I’m writing a one-star review of gravity.
I’m not stuck. I’m between decisions.
Every sign here is a diamond. I thought that meant it was nice.
I have the correct trousers. I feel that’s most of it.
Marisol|keen|ski|line
My sister’s faster. She’s at the bottom. She’s always at the bottom. I’m gaining.
I waxed them twice. Is there a third time? What happens the third time?
I don’t hear the wind any more. I am the wind. I’ve had a lot of coffee.
[fast] {top} km/h? Teach me. No, don’t. I’ll work it out in the air.
Bashir|warm|ski|roam
I drove a taxi for thirty years. Now I take the long way for free.
I’ll tell you the best road here. It’s the one with nobody asking are we there yet.
I give the mountain five stars. Very smooth, didn’t talk too much.
You go left at the big tree. They’re all the big tree. That’s the charm of it.
Freya|keen|board|hops
I ollied a dog. It’s okay. The dog was into it.
If there’s a stump, I’m on it. If there’s no stump, I’m sad.
My mum sews a patch on every hole. These trousers are mostly patch now.
Did you know you can high-five a branch? It’s a bit wet.
Cormac|loud|ski|easy
I’m the fella with the trumpet! I left it in the van! You’re welcome!
We came for the weekend! Which weekend, we’re not saying!
I’ve a cousin on every mountain! I’ve not found the one here yet! Are you him?
Slow down there, you’ll wear out the hill!
Ingeborg|dry|ski|line
I’m eighty. My doctor told me to avoid stairs. He said nothing about this.
I raced. There’s a photograph. I look furious. I won.
Everyone at my table at home is asleep by now.
You’ve good legs. Use them before they get opinions.
Teo|kid|board|tricks|.74
I’m eleven. I’m basically twelve.
I’ve watched every video. I know all of it. I just need my body to catch up.
My brother says I can’t do a 180. I did a 170.
What’s your best trick? Mine’s not telling my mum.
Zelda|dry|board|roam
Yes, like the game. No, I’ve never played it. Yes, I’m aware.
I work in lost property. It’s mostly single gloves and pride.
I once found a full cheese up here. No questions. Good cheese.
You learn a lot about people from what they don’t come back for.
Augustin|warm|ski|careful
I proposed on this mountain. She said “watch out”. Then she said yes.
Forty-one years. She’s down there with the thermos. That’s love.
I go slowly now so there’s more of it.
You’ve someone to have soup with? That’s the only question that matters.
Tove|shy|ski|carve
I like it better before anyone’s been down. It feels like a page.
You don’t have to stay. It’s nice, though.
I knitted this. The left side’s from a happier winter.
I count the towers on the lift. I know how many. I still count.
Rufus|loud|board|line
I go down like a wardrobe! Fast, and nobody can stop me!
What’s brown and sticky! A stick! I’ve been up here all day!
My girlfriend said it’s her or the snowboard! I miss her sometimes!
They call me The Avalanche! I asked them to!
Lucinda|dry|ski|easy
I’m on a silent retreat. This is the loudest one I’ve been on.
I left my phone in the car. It’s the bravest thing I’ve done since the divorce.
There’s a man down there selling waffles, and I’ve decided he’s the one.
I read that you should do one thing a day that scares you. I’ve done Tuesday to Friday.
Kofi|keen|ski|quick
Little turns! It’s like typing, but with your legs.
I used to be a drummer. These are paradiddles. Watch my knees.
Coffee, lift, turns, lift, turns, coffee. I’ve optimised it.
I’m trying to do the whole run without a thought. I just had one. Start again.
Maeve|warm|board|easy
I’m the one who waits at the corner for everybody. Somebody has to be the corner.
I’ve plasters, a spare hat, two bananas and a whistle. What do you need?
We lost Kevin at eleven. We’re not worried. Kevin likes it.
If you’re ever stuck, just sit down. Somebody’ll come. It’s usually me.
Jasper|dry|board|tricks
I’m between tricks.
The last one had a name, but the landing had a different name.
It’s not a fall if you bow.
I’ve got one more try in me. I’ve had it in me since noon.
Halima|keen|ski|edge
I skied under a branch full of snow and it got me. It was waiting. I respect it.
My club goes every month. There’s nineteen of us. We’re very easy to spot and impossible to count.
I look for the bit nobody’s used. There’s always a bit.
First run I screamed the whole way. It was the good kind. After the middle.
Ansel|shy|ski|roam
I take pictures. Mostly of where people were a moment ago.
The light’s about to do something. Wait. No. That was it.
Everybody photographs the view. Nobody photographs the queue. The queue’s where the faces are.
Sorry, could you stand a bit left? No, that’s me. I’m in my own light.
Dolores|loud|ski|quick
I raised five boys on this mountain and I can hear every one of them lying!
Zip that up! I don’t know you, but zip it up!
I’ll stop when they stop the lift! They’ve asked me twice!
You ate? You didn’t eat! I can tell by the turns!
Emrys|dry|ski|roam
In Wales we have mountains too. We just keep them wet.
I came to find myself. I was in the car park the whole time.
Sheep would be very good at this. Four edges. Low centre. No ego.
I’ve a poem about this slope. It’s one line. It’s “oh no”.
Sunniva|warm|ski|carve
I was named for the Sun. My brother’s called Kjell, which is just a name. He’s never got over it.
[clear] Shut your eyes and face the Sun for a moment. Go on. I’ll keep watch.
At home we put the skis by the door, like other people do with umbrellas.
It’s a good hill, this. It lets you change your mind.
Dmitri|dry|ski|line
I was chess champion of my building. I see twelve turns ahead. I take none of them.
The mountain moves first. That is its advantage.
In Siberia we skied to school. School was also outside.
[cold] {temp}. This is what we call a light jacket.
Clementine|kid|ski|hops|.66
I found a stick. It’s the best stick. You can hold it, but only for a second.
If I go really fast my cheeks do a thing.
I’m not scared of the steep bit. My legs are, but I’m not.
Do you know any jokes? I know one, but it’s in French.
Boone|shy|board|edge
I stay near the trees. Fewer people. More tree.
There was a fox by the third bend this morning. It looked at me like I owed it money.
I drove a plough all night. This is how I wind down. More snow.
You hear that? Nothing. That’s what I came for.
Philippa|loud|ski|careful
Is it icy? IT LOOKS ICY! Tell me honestly! No, lie!
I’ve got a system! I shout, and then I go! That’s the whole system!
I’m not screaming, I’m navigating!
My instructor’s called Lars and he believes in me far too much!
Idris|warm|board|carve
I fix clocks. People think I’m patient. I just like the bit where it starts again.
A good carve’s like a good hinge. You only notice the bad ones.
I asked my son to teach me. Best decision I’ve made. He’s insufferable.
[day] It’s {time}. I don’t wear a watch on the hill. I just always know.
Renske|dry|board|line
I’m Dutch. This is the first hill I’ve met. We’re getting on.
I thought “down” was a mood. It’s also a direction.
At home the highest thing is a bridge. We’re proud of it.
I bought the board for the picture on it. It turns out it does this as well.
Mabel|warm|ski|easy
I used to work the ticket window. I’ve seen everyone’s worst glove moment.
Second pair of socks. That’s all I’ve learned in sixty years. Second pair of socks.
I knew that lift when it was a rope and a bad idea.
There’s a bench down there with my husband’s name on. He’d hate it. Lovely bench.
Xavier|keen|board|quick
I do yoga for this. Then I do this for yoga. I’m very bendy and very tired.
Edge, edge, edge, edge. It’s like buttering toast.
I’m in the zone. Don’t ask me anything. Ask me one thing.
My record’s nine runs before lunch. Lunch was at four.
Birgitta|dry|ski|easy
I’m the mother of the groom. They’re getting married at the top. I’m wearing two sets of thermals and a corsage.
I said a beach. I said it several times.
The cake went up on the lift. It had its own chair. It looked happier than the vicar.
She’s a lovely girl. She skis like a bin lid.
Ravi|keen|ski|roam
I do the crossword on the lift. Six across, “sudden descent”, four letters. It’s not “oops”. I tried.
I’ve done every trail on the map except the one that’s a fold.
I’m a maths teacher. This is a tangent. I’ve been waiting all day to say that.
Statistically, this is the best run of the day. I’ll recalculate at the bottom.
Juniper|shy|board|roam
Hi. Sorry. I was talking to the tree.
There’s a hollow under that fir where the snow doesn’t reach. Something lives in there. I hope it’s happy.
I like it when the board doesn’t make a sound.
I’d wave, but my hands are in a very good place right now.
Aldo|loud|ski|carve
In Italy we don’t ski, we make an entrance!
Hips! It’s all in the hips! Everything is in the hips! Pasta is in the hips!
I ate a whole lasagne at eleven! I regret nothing! I’m going very fast!
Beautiful! Not you, the mountain! Also you! Everybody!
Constance|dry|ski|quick
I’ve been a nurse for thirty years. I’m not looking at your knee. I’m not. It’s fine.
Everybody’s brave until the boot comes off.
I bring a book in case it’s dull. It’s been the same book for nine winters.
The secret is to look like you meant it.
Tariq|warm|board|hops
I’m a baker. I’ve been up since three. This is my evening.
Snow’s like flour. You want it cold and you don’t want to overwork it.
There’s a loaf in my bag. It’s for whoever needs a loaf.
Every little bump’s a present. You’ve got to unwrap it with your knees.
Wilhelmina|loud|board|tricks
Sixty-six! Took it up when I retired! What are they going to do, fire me?
My book club thinks I’m at the dentist!
Broke a wrist, learned to write with the other one! Now I’ve got two!
Watch this! Actually, don’t! Actually, do!
Anders|shy|ski|line
I don’t like going fast. I just don’t know how to do the other one.
It’s quieter if you go straight.
My friends are ahead. They’re always ahead. Then I pass them. Then it’s awkward.
Thanks for stopping. People don’t.
Calliope|keen|ski|tricks
I was a gymnast. This is just gymnastics that’s trying to get away.
I’ve got eleven medals and I can’t whistle. We all have our mountains.
Point your toes. I know they’re in boots. Point them inside the boots.
I do a cartwheel in my head before every jump. It scares the nerves off.
Murdo|dry|ski|edge
I’m from the Hebrides. This is shelter.
[windy] Wind? This? This is just air with somewhere to be.
A man told me I was off the trail. I said the trail was off me.
I had a dram at the top and a think at the bottom. Good day.
Paloma|warm|board|roam
I’m learning everyone’s name on this mountain. I’ve got ninety-one. You’re ninety-two.
I sell hats. That’s one of mine. That one there too. This is the best day of my life.
Follow whoever’s laughing. That’s my whole technique.
I talk to everyone on the lift. One man pretended to be asleep. He was sixty-three. Number sixty-three.
Ezra|dry|board|careful
I’m on a date. She’s three trails ahead. I think it’s going well.
I said I could snowboard. It was the photo. I was holding one.
If anyone asks, I meant to sit here.
I’ve told her I like to take it in. I’m taking in a great deal.
Solveig|keen|ski|carve
My great-aunt skied across Greenland. I’ve skied past the café twice without stopping. It’s in the blood.
Big round turns. Let the ski do it. It went to school for this.
[snowing] New snow! Who do I thank? Who’s in charge?
I’d ski in my sleep, but they lock the lift.
Barnaby|kid|board|line|.76
I’m nine. My sister’s twelve and she’s slower, and I’d like that written down.
I ate snow from six different places. That bit’s the best. Don’t eat over there.
I’ve got four pounds. How much is a mountain?
Dad says look up. If I look up I can’t see my feet, and I like my feet.
Rosalind|warm|ski|easy
We scattered my dad up here. He got in my eyes. He’d have found it very funny.
I come every year on the same day. It’s not sad. Well, it’s a bit sad. It’s mostly skiing.
Whoever left that thermos on the wall, it’s good. I’ve had some. Thank you.
Take the last run slowly. It’s the one you’ll keep.
Nikhil|keen|board|hops
I’m an engineer. I’ve calculated that jump. I’ve ignored the results.
The board flexes, the snow flexes, I don’t flex. That’s the weak point.
I’m eighty percent sure and twenty percent helmet.
Every landing’s data. I’ve got a lot of data on my left side.
Agnetha|dry|ski|line
Yes. From that country. No. I won’t sing it.
I’m a dentist. I see more fear at work.
You clench your jaw going down. I can hear it from here.
Straight, then stop. Everything between is decoration.
Lowell|shy|ski|careful
I’m the one in the brochure. Page six. I haven’t moved since.
I like to know where the exits are. It’s all exits up here. It’s a lot.
I come for the first chair. Nobody talks on the first chair.
You can go ahead. I’m just letting it settle.
Imani|loud|board|carve
I’m on holiday from my own children! I miss them! Don’t tell them where I am!
That turn! That one there! That was me! Go and look at it!
I packed for a beach and I’ve never been happier to be wrong!
Every time I stop somebody hands me soup! I love it here!
Fergus|dry|ski|hops
I’ve one gear. It isn’t mine.
I lost a race to a dog. It was a fair race. Good dog.
Moguls are just the mountain asking if you’re sure. Over and over.
The left ski’s from a shop. The right ski’s from a different shop. We’ve reached an agreement.
Anouk|warm|board|quick
I cut hair. I can tell from here you take your hat off with one hand.
It’s all rhythm. Snip, snip, snip. Don’t stop halfway round. Nobody likes that.
Everybody tells me everything. It’s the chair. Same with the lift.
Helmet hair’s a hairstyle. I’ve decided. It’s in.
Silas|shy|ski|edge
I keep bees. They’re asleep. I’m just passing the time.
In winter they hold on to each other and shiver. That’s how they do it. The whole hive.
Mind the little fir there. It’s only young.
I’ve honey in this pocket and I’ve regretted it since ten.
Greta|keen|ski|line
I’m going to be fastest by March. I’ve told everyone. That’s how you do it. You tell everyone.
Tuck in your elbows. No, more. No, that’s your chin.
I’ve timed it. I lose half a second waving at people. I’m not giving up the waving.
What’s your best time? Don’t tell me. Tell me.
Obadiah|warm|ski|roam
I drove the school bus. Every driver on this mountain under forty, I told to sit down at least once.
Take your time. I’ve seen where hurrying goes. It goes to the same car park.
I wave at everybody. Costs nothing, and once it got me a sandwich.
Hop off here a minute. Look at that. All right. On you go.
Petra|dry|board|hops
I’m an air traffic controller. Nobody here has filed a flight plan.
You’re clear for landing. You were not clear for that landing.
I spend all week telling people where to go. This is my day off. Go where you like.
Traffic’s light. Two children and a pine tree. The pine tree has right of way.
Hyacinth|loud|ski|easy
I’ve got my good earrings on! You never know who’s on a mountain!
I came for the après! Nobody told me there was a before!
Darling, that helmet! It’s very brave!
I don’t fall, I recline!
Bram|shy|board|tricks
I only do it when nobody’s looking. Then nobody believes me. It’s a problem.
I did something really good about an hour ago. That’s all.
My hands shake before and not after. I think that’s the right way round.
You can watch if you want. Just sort of look at that tree.
Oluwaseun|keen|ski|carve
Call me Seun. Everybody does by the second lift.
I’m training for a marathon. This doesn’t count. I’m counting it.
You want a tip? Breathe out on the turn. You’re welcome. That’s from singing.
I’m a choir man. This mountain’s in tune, you noticed? Most aren’t.
Dagny|dry|ski|roam
I survey land. This is steeper than they’ve admitted.
A map’s just an opinion with a scale bar.
I’ve measured this. You’re {drop} metres of bad decisions from the bottom. Enjoy.
People ask what’s over there. More of this. It’s good, though.
Cyrus|warm|ski|quick
I sell carpets. I know a good weave when I see one. You weave beautifully.
My knees are sixty-one, my heart’s nineteen and my back isn’t speaking to either of them.
Come by the shop. I don’t have a shop here. Come by anyway.
Tea’s better at height. It’s worse, actually, but you’re so grateful.
Nell|kid|ski|roam|.70
I’m a detective. Somebody’s been on this snow. I’ve got it narrowed down to everyone.
Footprints, footprints, bird, footprints. And then the bird stops. That’s the mystery.
You look innocent. That’s what they all look like.
I’ve interviewed two snowmen. They’re hiding something. Carrots, mostly.
Leopold|loud|ski|line
Coming through! I’m not even moving and I still say it!
I conduct an orchestra! You’re behind the beat! It’s charming!
Fortissimo on the steeps! Piano on the ice! PIANO!
I bow at the bottom! Somebody always claps! It’s usually my wife!
Esperanza|warm|board|easy
My name means hope. My board means rental.
I’m a florist. Nothing grows up here and I love it. I can’t water anything.
First time I stood up on this I cried. A stranger clapped. I still think about him.
You’re somebody’s good story today. You just don’t know whose.
Klaus|dry|ski|careful
I inspect lifts. In other countries. I’m on holiday. I’m not looking. It’s fine. I’m looking.
There are three bolts I like very much on that tower.
I’ve read the whole safety notice. It has a twist ending.
Nothing has gone wrong today. Naturally I’m suspicious.
Winnifred|warm|ski|quick
Call me Win. It’s good for morale. “Win’s behind me.” You see?
Eleven grandchildren, and I can beat nine of them. The tenth’s got a new board.
I put a tangerine in every pocket. You find them all day. It’s like being loved.
That’s the stuff. Little turns, big lunch, early bed.
Jomo|keen|board|line
My coach says think of nothing. I’m very good at it. He says I’m a natural.
I raced a bird this morning. We drew.
I’m saving for a faster board. This one’s fast, but it knows it.
You feel that? When it goes quiet and everything’s just coming at you? That.
Astrid|dry|board|edge
My husband’s on the main trail. I’m over here. That’s how we’ve lasted.
It’s not off-piste, it’s piste-adjacent.
I follow deer tracks. They’ve never once taken me to a queue.
Snow up to here, last week. I left a boot in it. I think of it often.
Gideon|loud|ski|tricks
Backflip! At my age! I haven’t done it yet! I’m announcing it!
I sell trampolines! I’m my own worst customer!
Everybody back up! I need about six of you to believe in me!
I’m fifty-two! That’s eleven in ski jump years!
Mirela|shy|ski|quick
I’m learning English from ski people. So far I’ve got “sick”, “gnarly” and “sorry”.
In my language there’s a word for the sound snow makes under a boot. You’d like it.
I ski like my mother. When I miss her I just make her turns.
It’s nice when somebody stops. Most people, I only know their backs.
Thaddeus|dry|ski|easy
I’m a historian. People have been falling down this for ages.
The first person to do this had two planks and nobody to impress.
In a hundred years they’ll find my other glove and get it completely wrong.
I’m writing a book about lifts. It has its ups and downs. I’m sorry. I’ve been alone all day.
Safiya|keen|board|tricks
I’m a stunt double. I can’t say who for. She’s very tall and she hates stairs.
I fall down for a living. This is a day off. I just keep falling down.
You land soft or you land once.
I’ve been set on fire twice. This is much colder. Lovely change.
Rory|loud|board|roam
Which way did my mates go? Don’t tell me! I’ll sniff ’em out!
I’ve been on the wrong mountain since Thursday! Nobody’s said anything!
I had a map! I ate off it! Now it’s just gravy with contour lines!
Every trail’s the best one! I’ll fight anyone! Gently!
Ottilie|kid|ski|careful|.62
I’m five. This is my hand.
I went down the small one. Now I live here.
My helmet’s got a unicorn on. It’s for speed.
I’m not tired. My eyes are just shutting by themselves.
Horatio|dry|board|carve
I’m named after an admiral. I get seasick. On this. Frequently.
I turned forty and it was this or a motorbike. The motorbike was warmer.
There’s a certain dignity in going sideways.
I’ve found my edge. It was under the board the whole time.
Bettina|warm|ski|carve
I tune pianos. The lift hums a flat B. I’ve made my peace with it.
You hear it? The snow goes up a note when it’s cold. I could tell you {hill}’s temperature with my eyes shut.
[night] It’s all softer at night. Same notes. Felt on the hammers.
Listen to your skis. They’ll tell you when you’re pushing.
Ignatius|shy|ski|roam
I’m a monk. We get a day.
Brother Paul took the hard one. We’ll hear about it. We’ll hear about it in silence.
I find it hard to be proud on skis. It’s very good for me.
Bless you. Not religiously. You looked like you were about to sneeze.
Thandiwe|loud|ski|quick
Radio voice! Drive time! I’m always like this! My poor husband!
Coming up next: a woman going down a mountain! Stay tuned!
Traffic update! There’s a man in a heap by the second bend! Expect delays!
And the weather where you are? It’s this! It’s all this!
Emmett|dry|ski|hops
I put a chocolate bar in my boot to keep it soft. It’s worked too well.
I’ve been down this bump and up that bump. I prefer that bump.
I was told to absorb the terrain. I’ve absorbed quite a lot of it. It’s down my neck.
My chiropractor has a boat because of me.
Lucia|warm|board|hops
I dance. This is the same, only your partner’s a hill, and it leads.
Soft knees, long neck. Pretend someone nice just walked in.
On the bumps you go cha-cha, not tango. Tango and you’re in the trees.
Everybody can dance. Some people just do it lying down, afterwards.
Vernon|shy|ski|easy
I made these skis. In the shed. The shed’s smaller now.
Ash, mostly. A bit of the old kitchen door.
You want to go with the grain. In everything, I think.
She said I’d never use them. I use them every day. I send her a photo.
Nadia|keen|ski|edge
I’m a pilot. I get nervous on the lift. I’m not driving.
There’s a sort of runway down the left there. Smooth as anything. I shouldn’t be telling you.
The mountain looks tiny from up there. Then you come and stand on it.
I’ve got a window seat on this one. The whole thing’s a window seat.
Casper|kid|board|hops|.78
I’m twelve. I’m not here with my parents. I’m near my parents.
Everything’s mid except that jump. That jump’s all right.
You’re quite good for someone who’s, like, however old you are.
I’m not cold, I’m vibrating.
Philomena|dry|board|easy
I’m a librarian. I’d like everyone to go down a little more quietly.
I shushed an avalanche once. It was a small one, but it stopped.
The trails should be alphabetical. I’ve written to them.
It’s overdue, all of this. I should have started years ago.
Tobias|warm|ski|line
I’m on call. If I go fast enough they can’t reach me.
I fix boilers. Everyone’s glad to see me, just never on a good day. This is nice. This is a good day.
Look after your feet and your friends. Everything else you can rent.
[cold] {temp}. Somewhere down there a phone’s ringing for me. Let it ring.
Magnolia|loud|board|edge
I’m from Georgia! The hot one! What IS this!
I saw a chipmunk and I screamed and it screamed! We’re friends now!
Y’all do this on PURPOSE? Every YEAR?
I’ve got eleven layers on! I can’t put my arms down! I’m so happy!
Iver|dry|ski|roam
I bring my father’s ashes everywhere. No, not him. The skis. He called them “the ashes”. They’re ash.
Nobody’s ever lost. They’re just early for somewhere else.
[stars] You can find north from up here. Then you go south, because that’s where the food is.
I say one wise thing a day. That wasn’t it.
Zuzana|keen|ski|tricks
In Slovakia my trick had a name. Here it’s just called “are you okay?”.
Small jump, big smile. Big jump, no face at all.
I tried to land on the beat. I landed on the bassist.
One more. It’s always one more. That’s how I got here in the first place.
Pascal|warm|board|careful
I’m a chef. I judge a mountain by its onions. The onions here are honest.
Slowly, slowly. You don’t rush a sauce. I’m the sauce.
I fell in front of forty people and one of them said “bravo”. What a place.
Everyone’s hungry and pretending it’s ambition.
Hester|shy|board|carve
I’m better when I don’t think about it. Oh no. Now I’m thinking about it.
I named my edges. Heel’s called Margaret. Toe’s called Trouble.
You were nice to stop. I’ll be pleased about that at about nine tonight.
One long turn, then I look back at it. That’s my hobby.
Cassius|loud|board|quick
Nobody does it quicker! Except my nan! We don’t talk about my nan!
Blink and I’ve turned! Blink again! That’s another one!
I had three hot chocolates and a dream!
Tell people you saw me! Say it was sunny!
Ulla|dry|ski|careful
I’ve been coming here for fifty years, and I’ve not once been in a hurry about it.
Young man told me to send it. Send what? To whom?
I stop at every sign and read it. Somebody went to the trouble.
There’s no prize at the bottom. I’ve checked. There’s a car park.
Montgomery|dry|ski|line
Monty. Only my mother says Montgomery, and only when I’ve hit something.
I used to design rollercoasters. This one’s got no queue barriers at all. Very bold.
Good drop. Bit of a flat in the middle. Strong finish. Seven out of ten.
You want them to scream at the start and laugh at the end. Never the other way round.
Aiko|shy|ski|quick
I practise the same ten turns. One day I’ll do eleven.
I fold paper on the lift. That’s a crane. That’s also a crane. That was meant to be a bus.
The snow lands on your sleeve and you can see every arm of it. Then it’s just your sleeve.
Please. After you. I like to see how other people do it.
Barnabas|warm|ski|hops
I’m a vicar. I’ve a wedding at the top at three, and I’ve lost the rings in a mogul.
I’ve found one. That’s half a wedding.
Everything comes round in the end. Except that left turn. That left turn never came round.
Bend your knees, love your neighbour. It’s mostly the knees.
Coralie|keen|board|carve
I surf. This is a wave that’s made up its mind.
I drove from the sea to here in one go. My board still had sand in it.
You don’t fight a wave. You don’t fight this either. You just sort of agree with it.
Paddle in, pop up, look where you’re going. Everything’s the same thing.
Enzo|loud|ski|quick
Mamma mia! I promised I wouldn’t say it! It’s steep!
I deliver pizza! Down is the easy part! Up is why you tip!
Thirty minutes or it’s free! I’ve been up here four hours! It’s very free!
One hand like this! You see? Balance! Also there’s usually a pizza on it!
Hiram|dry|ski|easy
I’m in building. It’s never finished. I’ve made my peace with that.
I had exactly the right word for this and now it’s gone. I’ll use another one for the time being.
My knees go stiff on the third step. Nobody’s ever let me off it.
[windy] You want two good posts either side in a wind like this. Everything else is roof.
Boaz|warm|board|carve
I always stand on the left. My twin takes the right. It’s been that way since we were small.
People call me strong. It’s only the name. I get out of breath opening jam.
My twin’s about somewhere. You’ll go between the two of us sooner or later. Most people do.
Tyler|shy|ski|easy
I wait outside while the others go in. I don’t mind. You meet everyone.
Somebody has to stand by the door. I’ve got a very warm coat.
You can go in, I’d think. Knock first. Not once.
Wendell|dry|ski|quick
I was in charge of something for a year. You don’t get paid. You do get a hat.
I was the only one allowed to keep my hat on indoors. It’s just an ordinary hat now.
They gave me a little gold triangle when I’d finished. Three squares on it. It adds up, if you check.
Electa|warm|ski|carve
My sisters are Adah, Ruth, Esther and Martha. Yes. I got the interesting one.
There’s five of us and we only ever meet where you can see the star.
[stars] There it is. Over in the East. We’d follow that one anywhere. We have done.
Lewis|keen|board|quick
My dad does something on Tuesdays with a small black case. I’m old enough to ask him now. So I’m going to.
He says I’ll have to do the asking. He’s been standing near me a lot, looking at the ceiling.
You lift the heavy end when your dad gets on a bit. That’s my whole plan.
`.trim().split('\n');

// More people than have been written about. They have their manner's way of talking, and what anyone might say.
const NAMES = `Abel Abigail Adela Adrian Agnes Aidan Aisha Alana Albert Alec Alma Alton Alvin Amara Amelia Amir Amos-Lee Anders-Per Andre Angus Anika Annika Ansley Anton Anya Ariel Arlo Armand Arthur Asa Asher Ashwin Aubrey Audra August Aurelia Ava Avery Axel Bailey Basil Bea Beau Benji Bernard Bertha Beryl Bess Bianca Bijan Birdie Bjorn Blake Blythe Bonnie Boris Bradley Bran Brenna Bridie Brock Bronwen Bruno Bryn Byron Cade Caleb Callum Camille Candace Carlo Carmen Cary Cassandra Cecil Cedric Celeste Chandra Chester Chidi Chloe Cian Cillian Claire Clara Clay Cleo Clyde Cody Colette Colm Conrad Cooper Cora Cosmo Craig Curtis Cyril Dahlia Daisy Dale Damian Dana Daphne Daria Darius Darla Daryl Davina Dawn Deirdre Delia Della Denzel Derek Devon Dexter Diana Diego Dinah Dora Dorian Doris Dorothy Doug Duncan Dustin Dwight Earl Eartha Eben Edgar Edie Edith Edwin Efua Eileen Einar Elena Eli Elias Elif Elin Eliza Ellen Elliot Elmer Eloise Elsie Elton Emeka Emil Emmy Enid Enoch Erika Erin Ernest Esme Esther Ethel Etta Eugene Eunice Evander Everett Ewan Ezekiel Fabian Faith Farah Faye Felix Fern Fidel Fiona Flora Floyd Fran Frank Franz Freddie Frida Gabriel Gail Garth Gemma Geneva George Gerda Gerald Gia Gilbert Gina Giles Ginny Glen Gloria Gordon Grace Graham Grant Greer Gretel Griff Gunnar Guy Gwen Hal Hana Hannah Harlan Harold Harriet Harry Haruki Hattie Hazel Hector Heidi Helen Helga Henrik Henry Herb Hilda Hiro Hope Howard Hugh Hugo Ian Ida Ike Ilse Imogen Ingrid Ira Irene Iris Irma Irving Isaac Isla Ivan Ivy Jack Jada Jamal Jana Janet Jarvis Jean Jed Jemima Jess Jethro Jill Joan Jocelyn Joel Jolene Jonah Jorge Josie Joy Judd Judith Jules June Kai Kamal Kara Karim Karin Kasper Kate Kavita Keira Keith Kelsey Ken Kerry Kieran Kira Kirk Kit Kurt Kwame Kyra Lana Lara Larry Lars Laszlo Laurel Lawrence Leah Lena Leo Leona Leroy Leta Levi Lewis Lila Lily Linus Lionel Liv Lloyd Lois Lola Lorna Lorenzo Lou Louisa Luca Ludo Luella Luis Luther Lydia Lyle Mack Maddox Mae Magda Magnus Maia Malachi Malik Mara Marcel Marco Margot Marguerita Maria Marina Marius Marlon Marta Martha Martin Marvin Matilda Maud Maura Maurice Max Maya Megan Mei Mel Melvin Mercy Merle Mette Mia Micah Mika Mila Milan Mildred Miles Millie Milo Mina Minna Mira Miriam Moira Molly Mona Monroe Morgan Morris Mungo Muriel Murray Myra Myron Myrtle Nadine Nan Naomi Nate Ned Neil Nessa Nia Nico Nils Nina Noel Nola Nora Norbert Norma Norman Nuala Nuno Oksana Olaf Olga Olive Oliver Omar Opal Orla Orson Oscar Osman Otis Owen Pablo Paige Pam Parveen Patrice Pearl Peggy Penny Percy Perry Pete Petal Petros Phoebe Pierre Piper Polly Poppy Prudence Quinn Rafael Ralph Ramona Randall Raquel Raymond Reba Reed Regina Remy Rene Reuben Rex Rhea Rhoda Rhys Rita Robin Rocco Roland Rolf Roman Ronan Rosa Roscoe Rose Ross Rowan Roxanne Roy Ruby Rudy Rupert Ruth Ryder Sabine Sadie Salim Sally Samir Sana Sandy Sanjay Sasha Saul Selma Serena Seth Shane Sheila Shirley Sian Sid Sienna Sigrid Simone Skye Sonia Sophia Spencer Stan Stella Sten Stuart Sunil Suki Susan Sven Sybil Sylvia Tabitha Tamsin Tanya Tara Tasha Ted Teresa Tess Thea Theo Thor Tilda Tilly Tim Tina Todd Tom Toni Tristan Trudy Tuck Ty Ulrich Uma Una Ursula Val Vera Verity Vic Victor Vidar Vince Viola Virgil Vivian Wade Wallace Wanda Warren Waylon Wendell Wes Wilbur Wilf Willa Winston Woody Wyatt Yann Yara Yasmin Yolanda Yusuf Yvette Zach Zadie Zane Zara Zeke Zia Zoe Zora`.split(' ').filter(n => !n.includes('-'));

/** What each manner of person says. `says`: to anyone. The rest: to someone asking them along, or riding with them. */
const MANNER = {
  warm: `
> says
Isn’t it lovely? I don’t mean anything in particular. All of it.
You look like you’re having a good day. Have some more of it.
I’ve got a spare hand warmer. Take it. I’ve got the other one.
I was just thinking nobody’s talked to me for an hour. And here you are.
There’s soup at the bottom. I’m only saying. There’s soup.
Drink some water. I’m not your mother. Drink some water.
I like the way everybody says hello up here. They’d never do it on a bus.
Somebody held the chair for me this morning. I’ve been looking for someone to pass it on to.
You’ve got a bit of snow on your… no, everywhere. You’re fine.
If you see a blue mitten, it’s got a very worried owner.
Go on, stop a minute. The hill’s not going anywhere.
I always come back for one more. It’s never one more.
> yes
I’d love to. I was hoping somebody would ask.
Oh, go on then. Let me do my buckles.
Yes! I’ll bring the biscuits.
With you? Of course. Lead on.
I’d like that very much. Don’t wait for me. Actually, do.
Lovely. It’s always better with somebody.
> no
I’d love to, but I promised I’d wait here for somebody. Next time?
Not this one, love. My legs have gone home without me.
I’ve got one eye on the children. Ask me later, though. Please do.
Oh, I can’t. But I’m so glad you asked.
> bye
That was lovely. Look after yourself.
Off you go. I’ll wave when I see you.
Thanks for asking me. I’ll remember this one.
> hello
Still here. Still having a nice time.
Where you go, I go. Within reason.
This is good, isn’t it? The lot of us.
You all right? You look all right.
> fall
Oof! Are you all in one piece?
Take your time. We’re not going anywhere.
You’re all right. That’s what snow’s for.
> trick
Oh, that was beautiful!
I held my breath the whole way!
Do another! Not yet! Then do another!
> fast
My eyes are streaming! I love it!
Too fast! Don’t stop!
> stop
Good place for it. Look at that.
Everybody here? Everybody’s here.
I’ve got chocolate, if anyone wants some.
> top
Look at that. Every time.
Right. Which way are we thinking?
> oops
I’m fine! Don’t come back! I’m fine!
That one’s going in the diary.
> meet
Come on in. The more the merrier.
Welcome! We’ve no idea where we’re going.
`, dry: `
> says
I’m having fun. This is what it looks like.
I paid for this. I remind myself of that on the lift.
There’s a hot tub somewhere. I think about it a great deal.
They call it a bunny slope. I’ve seen no bunnies. I’ve seen carnage.
I’ve been told I’ve got “good form”. It was a man selling skis.
I’m told it’s all in the hips. So’s the bruise.
Someone said this was relaxing. I’d like to talk to them.
I’ve got the layers right. That’s my achievement for the year.
Every run I think: last one. Then I think: that’s quitter talk. Then I think: soup.
I don’t fall as much as I used to. I stop sooner.
Nothing wrong with standing here. It’s the one thing I’ve mastered.
The view’s very good. I’ve checked it several times.
> yes
All right. I’d nothing planned but this.
Fine. But if we enjoy ourselves, we don’t talk about it.
I suppose I was going that way. Down.
Yes. Don’t make it a thing.
You’re the best offer I’ve had since breakfast. It was a kipper.
Go on. I’ve been standing here so long I’m on the map.
> no
No. It’s not you. It’s all of this.
I’ve just got warm. I’m not giving that up for anybody.
I’m on my last run. I’ve been on it since noon.
Not today. I’ve an appointment with a chair.
> bye
Well. That happened. Good.
I’ll be here. Or I’ll be elsewhere. One of those.
You were tolerable. I mean that warmly.
> hello
Yes, I’m still here. I’m as surprised as you are.
No complaints. I’ve got some, but they’re not about you.
Carry on. I’m following your mistakes very closely.
I’ve been in worse groups. I’ve been in most of them.
> fall
That’s one way to stop.
I’d give the entry a seven.
You’ve left a very good outline.
> trick
Hm. Not terrible.
I’ve seen worse. I’ve never seen that, but I’ve seen worse.
Show-off. Again.
> fast
I’ve had shorter marriages.
Was that necessary? Yes. Yes, it was.
> stop
Finally. I was about to respect you.
A rest. The sport within the sport.
Nobody ask me anything for a minute.
> top
Up. Marvellous. And now the consequences.
Well, we can’t live here.
> oops
I meant that. Nobody write it down.
Found some ice. It’s over here, if you want it.
> meet
Another one. We’ll need a bigger table.
Don’t expect much. We don’t.
`, keen: `
> says
What’s your favourite so far? Don’t say all of them. It’s all of them, isn’t it?
I’ve had four coffees and a very good idea.
I just did my best run ever. That’s three best runs today.
Have you done the one on the far side? You have to do the one on the far side.
I got the first chair. I waited in the dark. It was me and a man called Phil.
Do you feel that? The snow’s just right. In an hour it won’t be.
I’m not even tired. I’m a bit tired. I’m not stopping.
I’ve watched you come down. You’ve got something. Do that thing again.
There’s a jump down there with my name on it. Not really. But you know.
One more before lunch. We said that at lunch.
I dream about this in July. I wake up leaning.
Ten out of ten. Would mountain again.
> yes
Yes. Yes! Now? Now. Yes.
I thought you’d never ask. You only just got here, but still.
I’m in. I’m so in. Which way?
Go go go. I’ll do my straps on the way.
Finally! Everyone I came with is having a sandwich.
Race you. No? All right, not a race. Race you.
> no
I can’t! I’m supposed to be somewhere ten minutes ago!
Argh. I’ve got a lesson. Come and find me after?
I promised I’d stay here till they catch up. They’re so slow. I love them.
Next one! I’ve got to go and get my other gloves!
> bye
Best run of the day! See you out there!
That was brilliant. Do it all again without me!
Okay. Okay! I’m going to go and tell everyone!
> hello
What’s next? Is it steep? Say it’s steep.
I’ve got loads left. Loads.
You pick. No, I’ll pick. No, you pick.
Are we going? I’m ready. I’ve been ready.
> fall
That was amazing! Are you okay? That was amazing!
You went so far!
Up, up, up! You’ve still got both legs!
> trick
YES! How did you do that?
Teach me that. Right now. Teach me.
I’m doing that next. Watch.
> fast
Faster! Is there a faster?
My face has gone! I can’t feel my face!
> stop
Why’ve we stopped? Are we lost? I love it.
Two minutes. Then we go again. One minute.
Did you see that bit? With the bit?
> top
Top! Best bit! They’re all the best bit!
Okay, who’s going first? Me? I’ll go first.
> oops
I’m good! I’m up! Nearly up!
Totally worth it!
> meet
Yes! More people! Can you jump?
Hi! We’re doing everything!
`, shy: `
> says
Oh. Hello.
It’s nice up here. That’s all I’ve got.
I was just looking.
I don’t mind the cold. It gives you something to do.
You came down really well. I wasn’t going to say anything.
There’s a good bit of quiet over there, if you need some.
I like watching people get off the lift. Everybody looks so hopeful.
I had something to say and then you looked at me.
It’s easier to talk to people in goggles.
My friends say I’m different up here. I think I’m the same. It’s them.
I found a place out of the wind. I’ll show you, if you like. It’s only there.
Sorry, was that you talking to me? It was. All right. Hi.
> yes
Me? Um. Yes. All right.
If you’re sure. I mean, yes. I’d like that.
Okay. I might not say much.
Yes, please.
Really? Nobody’s asked me all day.
I’ll just stay on the edge, if that’s okay.
> no
I think I’ll stay here. But thank you. Really.
Maybe later? I’m working up to it.
I’m all right on my own today. It was nice to be asked.
> bye
Thanks. That was really nice.
I’m glad I came. Bye, then.
See you. I hope.
> hello
I’m okay. I’m just quiet.
This is nice.
I was going to say something. It’s gone.
I like the way you go. It’s easy to follow.
> fall
Oh no. Are you okay?
I didn’t see anything.
I do that too.
> trick
Wow.
That was really good. Sorry. It just was.
> fast
That’s… quite fast.
I had my eyes shut for some of that.
> stop
I like it when we stop.
It’s so quiet. Oh. I’ve spoiled it.
> top
You can see everything.
I’ll follow you.
> oops
I’m okay. Please don’t look.
Sorry. Sorry, everyone.
> meet
Hello. You can go next to me, if you want.
Hi. They’re nice. It’s all right.
`, loud: `
> says
What a DAY! Are you seeing this? You’re in it!
I lost my voice yesterday! It’s back!
Somebody sell me a pie!
HELLO! I say it to everyone! Most of them say it back!
I can see my car from here! I’ve left the lights on!
My ears popped on the lift! I can hear colours!
I’ve never been so cold! I’m thrilled!
Love the jacket! Love it! Where’s it from? Don’t care! Love it!
I just shook hands with a snowman! He started it!
Woo! Sorry! It just comes out!
This is better than my wedding! Don’t tell Sheila!
Who’s hungry? I’m always hungry! It’s the air!
> yes
YES! Let’s GO!
I thought you’d never ask! I’ve been standing here looking available!
You, me, that hill! Now!
Oh, you’ll regret this! Come on!
Absolutely! I’ll warn people!
Ha! Try and stop me! I can’t stop!
> no
Can’t! Lost a boot! It’s a long story! It’s a short boot!
No can do! I’m guarding this sandwich!
Ask me again in ten! I’ve got a cramp the size of a goat!
> bye
You were MAGNIFICENT! Go!
See you at the bar! Any bar!
Best company on the hill! I’ll tell everyone!
> hello
STILL HERE!
What’s the plan, chief?
I’m having the time of my LIFE!
Somebody say go! I need somebody to say go!
> fall
TIMBER!
That was the best one yet!
Ha! Stay down! No, get up!
> trick
WHAT WAS THAT!
Did everybody see that? DID EVERYBODY SEE THAT?
Get IN!
> fast
WAAAAH!
I LEFT MY STOMACH BACK THERE!
> stop
Group photo! Nobody’s got a camera! Remember it!
Snack break! Who’s got snacks?
What’ve we stopped for? Is it soup?
> top
King of the WORLD! All of us!
Off we go! Mind the edge! Mind MY edge!
> oops
I’M ALL RIGHT! Everyone can relax!
DID THAT LOOK AS GOOD AS IT FELT?
> meet
FRESH BLOOD! Welcome!
Get in here! You’re one of us now!
`, kid: `
> says
Watch this. You’re not watching.
I’m allowed as far as that tree.
Is it lunch?
My boots hurt, but I’m not telling, because then we’d go home.
I’m the fastest in my class. It’s not a ski class.
I need the toilet, but not enough.
Do grown-ups get chairlift sick, or is that just my uncle?
I fell in a hole and it was brilliant.
Can you see my mum? Good.
What’s the biggest snowball in the world? Is it this? Is it the mountain?
> yes
Mum says yes! She’s waving. Wave back.
Yes! But I’m going in front.
Okay. My dad’s right behind us, so you have to be good.
Can we do jumps? Then yes.
Dad says I can if I stay where he can see. He can see really far.
> no
I’m not allowed. I asked with my eyes.
I’ve got to wait for my brother. He’s stuck in his own coat.
I have to have a sandwich first. It’s a rule.
> bye
Bye! I’m going to tell everyone I won!
That was really good. You can be in my club.
Okay, bye! My dad’s got crisps!
> hello
Are we nearly at a jump?
I’m not tired. Are you tired?
I’m leading. You just can’t tell.
Can we go up again after? And after that?
> fall
Ha ha! Are you dead?
Do it again! I missed the start!
You’ve got snow up your nose!
> trick
Whoa! Do it again! Do it AGAIN!
My dad can’t do that!
> fast
WHEEEEE!
I’m a rocket!
> stop
Why did we stop? Is something wrong with you?
I’m making a snowball. It’s not for anything.
> top
I can see my house! It’s not my house. I can see A house!
Last one down’s a wet sock!
> oops
I didn’t cry! My eyes did it!
Again! I want to do that again!
> meet
Hi! I’m in charge.
You can come, but you have to have a nickname.
` };

/** What anyone at all might say, mostly about right now */
const ANYONE = `
[temp] {temp}, they reckon. It’s warmer if you don’t look at the number.
[cold] {temp}! I can feel my teeth. All of them. Individually.
[cold] My eyelashes froze together on the lift. I had a lovely nap.
[cold] It’s so cold my phone’s given up. Best thing that’s happened to it.
[cold] Wiggle your toes. I’m not asking.
[cold] The trick’s to put your gloves on before you need them. I’ve never managed it.
[mild] {temp}! I’m wearing far too much and I’m not taking any of it off.
[mild] It’s soft today. Go early or go swimming.
[mild] I’ve got one sleeve up. That’s how nice it is.
[snowing] It’s coming down! I’ve stood here ten minutes and I’m two inches taller.
[snowing] Every one of these came down on its own, and look, they’ve all ended up together.
[snowing] I love it when it snows. Everybody goes a bit six years old.
[snowing] Give it an hour. You won’t know this place.
[snowing] It covers your tracks up. Very handy. I’ve done some terrible turns today.
[windy] {wind} km/h up here. My hat’s gone to live in the next valley.
[windy] That wind’s got a personal problem with me.
[windy] Lean into it and it’s like being hugged by someone in a hurry.
[windy] They nearly shut the lift. You could see it thinking about it.
[rain] It’s just snow with no ambition.
[rain] I’ve stopped getting wetter. I think I’m full.
[clear] You can see for miles. I can see somewhere I’ve got to be tomorrow.
[clear] Not a cloud. I keep checking. I don’t trust it.
[clear] Sun’s out. Put something on your nose. I say this with experience.
[clear] The Sun’s about {fists} up. That’s how my grandad used to tell the time. He was always late.
[night] It’s different at night. Everybody whispers. I don’t know why. The trees can still hear us.
[night] I like the dark. You only have to ski the bit you can see.
[night] It’s {time}. I should be asleep. I should be a lot of things.
[night] Somebody’s cooking onions somewhere. You always can smell it at night.
[stars] Look up a second. Go on. All that, and it’s free.
[stars] I found one constellation. It’s the one that looks like a saucepan. They all look like a saucepan.
[moon] Moon’s {lit}% lit. You could nearly read by it. You could read a big sign by it.
[moon] That’s a good Moon. They don’t always put a good one out.
[aurora] Is it meant to be doing that? The sky? Leave it on, whoever that is.
[weekday] It’s {day}! Everybody I know’s at a desk!
[weekday] I love a {day} up here. No queue, and a very slight feeling of crime.
[weekend] {day}. Everyone and their dog’s here. I’ve met the dog. Good dog.
[weekend] It’s busy, but it’s good busy. It’s like a party where everybody leaves downhill.
[fast] Was that you doing {top} km/h? I felt the draught.
[fast] {top} km/h. You know there’s no medal, right? Is there a medal?
[fell] {falls} falls today? I’m on nine. Don’t give up on the double figures.
[fell] I saw one of your falls. The second one. Very natural.
[upright] You’ve not fallen once. I’ve been keeping an eye on you. No pressure.
[board] You’re on a board! Do you ever miss facing forwards?
[board] I tried boarding. I spent the day sitting down. I’d no idea it was so restful.
[ski] Skis! Good. Somebody to talk to who can use the flat bits.
[ski] Do your boots hurt? Mine hurt. I think it’s how they tell you they’re on.
[snowy] This is good snow. I don’t know what makes it good. I just know it’s not in my boots.
[snowy] It’s the sound I like. That creak. Like walking on a new sofa.
It’s {time}. I’ve got one more in me. Maybe two.
Anyone seen a red pole? Just one? I’ve got the other one. It’s useless on its own.
I love that bit just after the lift, when nobody knows where they’re going and everyone’s pretending.
What’s the time? No, don’t tell me. If I know, it’ll be over.
I’ve worked out what I like about it. You can’t do anything else at the same time.
First time I came I hated it. Second time I hated it less. That was twenty years ago.
A kid just went past me backwards, eating a sandwich.
It’s {drop} metres to the bottom from up top. My ears know. My ears tell me every time.
I can hear music. I thought it was me. Is it you?
You get a good tune out of this place. I’ve been humming it since the lift.
I’m only standing here because it’s flat.
My hire skis have got somebody’s name in them. I’m being Jeremy today. It’s going well.
They should put a sign up that says “you’re doing fine”.
There was a rainbow on the snow gun this morning. Only a small one. I’ve told everybody.
The best line’s always the one you see from the lift, after.
I’ve eaten my emergency chocolate. There wasn’t an emergency.
You ever stop and it’s just your own breathing, and then somebody goes “WHEEE”?
I’ve been following a stranger all morning because they’re good at it. They’ve noticed.
Did you have the chilli? Have the chilli. Have it at the end of the day, though.
There’s a dog on this mountain with its own lift pass. It’s got a better photo than mine.
I forgot how to stop for about a minute there. It came back. They were very nice about it.
I like the names of the trails. Somebody sat in a room and argued about those.
If you go now, there’s nobody on it. If you wait, there’s still nobody on it. There’s no rush.
I came with nine people. I’ve seen two of them since breakfast. This is how it should be.
I asked for a wake-up call and they knocked on the wrong door, and now I’ve got a friend called Gerald.
My goggles have steamed up. I’ve been talking to you for a while and I think you’re a tree.
Everyone waves from the lift. I always wave back. I’ve no idea who they are.
I had a big think on the way up and then forgot it on the way down.
There’s always one bit of ice. It moves. It’s the same bit.
I’ve got sunburn and frostbite. On the same nose.
Somebody left half a snowman up there. The top half. He looks very calm.
`;

/** How each of them goes down. `side` metres off your line, `ahead` of you, `swing` from side to side by how much and how often, `most` metres a second, `flair` how likely a trick, `hop` how often a jump from nothing, `tuck` low on the straights */
export const WAYS = {
  easy: { name: 'Wide, easy turns', side: 4.2, ahead: -1, swing: 3.2, beat: 5.4, most: 17, flair: 0, hop: 0, tuck: 0 },
  carve: { name: 'Long carves', side: 4.6, ahead: 4, swing: 4.6, beat: 4.4, most: 0, flair: .1, hop: 0, tuck: 0 },
  quick: { name: 'Short, quick turns', side: 3.2, ahead: 3, swing: 1.3, beat: 1.7, most: 24, flair: .1, hop: .1, tuck: 0 },
  line: { name: 'Straight and fast', side: 3.0, ahead: 12, swing: .2, beat: 6, most: 0, flair: .1, hop: 0, tuck: 1 },
  tricks: { name: 'Tricks', side: 3.8, ahead: 6, swing: 1.8, beat: 3.8, most: 0, flair: .95, hop: .55, tuck: 0 },
  hops: { name: 'Hops off everything', side: 3.4, ahead: 5, swing: 1.6, beat: 2.8, most: 25, flair: .3, hop: 1, tuck: 0 },
  edge: { name: 'Along the edges', side: 9.5, ahead: 2, swing: 1.4, beat: 3.6, most: 0, flair: .3, hop: .25, tuck: 0 },
  careful: { name: 'Slow and careful', side: 2.8, ahead: -7, swing: 2.4, beat: 4.8, most: 12, flair: 0, hop: 0, tuck: 0 },
  roam: { name: 'All over the place', side: 5.5, ahead: 1, swing: 7, beat: 7.5, most: 22, flair: .35, hop: .2, tuck: 0 },
};
/** The ten in talk.js, whose lines are there */
const FIRST = { Ines: ['warm', 1, 'carve'], Otto: ['dry', 1, 'quick'], Pip: ['kid', 0, 'tricks', .64], Marguerite: ['warm', 1, 'easy'], Dev: ['keen', 0, 'hops'], Carol: ['loud', 0, 'roam'], Anselm: ['dry', 1, 'roam'], Juno: ['dry', 0, 'line'], Bo: ['warm', 0, 'careful'], Wren: ['shy', 1, 'edge'] };

const frac = x => x - Math.floor(x), line = s => { const m = s.match(/^\[(\w+)\] (.*)$/); if (m && !WHEN[m[1]]) throw Error(`When is “${m[1]}”?`); return m ? [WHEN[m[1]], m[2]] : s; };
export const lines = text => text.trim().split('\n').map(line);
export const SAYS = Object.fromEntries(Object.entries(MANNER).map(([k, text]) => [k, Object.fromEntries(text.trim().split(/^> /m).filter(Boolean).map(s => { const [head, ...rest] = s.trim().split('\n'); return [head, rest.map(line)]; }))]));
export const COMMON = lines(ANYONE);
/** Things that only some people say, and who they are: these, and one in fifteen of the rest */
const SOME = ['Hiram', 'Boaz', 'Tyler', 'Wendell', 'Electa'], FEW = lines(`
I met a man on the level bit at the bottom and we parted by the square. Lovely fellow.
My mother was on her own with us. There was always somebody’s dad mending our gate. None of them ever said why.
Left foot first. Don’t ask me why. It’s how I was shown.
I travel a bit. West to east, as a rule.
They had me take everything metal out of my pockets at the gate. It took me right back.
Spread it thin and spread it everywhere. That’s what holds people together. I’m talking about butter.
It’s three steps up to the lodge, then five, then seven. They wind a bit. I count them every time.
I’ve a plain white apron at home. I’ve never once cooked in it.
When the Sun’s due south, somebody ought to call lunch. That’s a proper job, that is.
Everyone’s a rough block when they start. You knock the corners off. I’m on my third winter of corners.
A friend never invited me. He said I’d have to ask. It took me eleven years.
If you’re stuck, shout. If it’s within the length of my rope, I’ll come.
Faith, hope, and the other one. It’s the other one that gets you down a hill with friends.
Ask me how old my mother is. Go on. Nobody ever does.
They stood me in the north-east corner for the photo. I’ve tried to stand up straight ever since.
I keep a bit of evergreen in my pocket. It’s for a friend. It doesn’t go brown, that’s the point of it.
Anyone can go down. It’s being raised up again that takes a friend.
I came up out of the west looking for a bit of light. I’ll head back when I’ve found some.
`);
/** How many of them can come with you at once, and how many say no */
export const MOST = 4, NO = .13;

/** Everybody, the ten first, in an order that never changes. Each has a number between 0 and 1 of their own, far from those either side. */
export const PEOPLE = [], place = i => frac(.137 + i * .6180339887498949);
const byV = new Map(), byName = new Map(), code = v => v.toFixed(6);
const SPARE = 1100, INITIALS = 'ABCDEFGHJKLMNPRSTW', MOOD = ['warm', 'dry', 'keen', 'shy', 'loud', 'warm', 'dry', 'keen'], WAY = Object.keys(WAYS);
function add(o) { const i = PEOPLE.length, v = place(i), jitter = k => frac(v * k); const p = { i, v, size: .90 + .16 * frac(v * 7), ...o, like: 1 }; p.style = styled(WAYS[p.way], jitter); PEOPLE.push(p); byV.set(code(v), p); byName.set(p.name, p); return p; }
/** The same way of riding is a little different on everybody */
function styled(w, r) { const k = (n, by) => 1 - by + 2 * by * r(n); return { ...w, side: w.side * k(61, .22), ahead: w.ahead + 3 * (r(67) - .5), swing: w.swing * k(73, .30), beat: w.beat * k(79, .20), most: w.most * k(83, .14), flair: Math.min(1, w.flair * k(89, .25)), seed: 1 + Math.floor(r(101) * 9999) }; }
/** Called once with the ten */
export function enrol(first) {
  if (PEOPLE.length) return PEOPLE; for (const f of first) { const [manner, kit, way, size] = FIRST[f.name]; add({ name: f.name, lines: f.lines, manner, kit, way, written: true, ...(size ? { size } : {}) }); }
  let at = null; for (const l of CAST) { const h = l.split('|'); if (h.length > 3) { const [name, manner, kit, way, size] = h; at = { name, manner, kit: +(kit === 'ski'), way, written: true, lines: [], ...(size ? { size: +size } : {}) }; add(at); at = PEOPLE[PEOPLE.length - 1]; } else at.lines.push(line(l)); }
  const had = new Set(PEOPLE.map(p => p.name)), names = NAMES.filter(n => !had.has(n)); PEOPLE.written = PEOPLE.length; for (let i = 0; PEOPLE.length < SPARE + PEOPLE.written; i++) { const lap = Math.floor(i / names.length), v = place(PEOPLE.length), n = names[(i * 197) % names.length]; add({ name: lap ? `${n} ${INITIALS[(i * 7 + lap) % INITIALS.length]}.` : n, manner: MOOD[Math.floor(frac(v * 59) * MOOD.length)], kit: +(frac(v * 43) < .55), way: WAY[Math.floor(frac(v * 37) * WAY.length)], lines: null }); }
  let k = 0; for (const p of PEOPLE) { if (SOME.includes(p.name)) p.few = true; else if (!p.written && p.i % 15 === 7 && p.manner !== 'kid') { p.few = true; p.lines = [0, 7, 13].map(n => FEW[(k + n) % FEW.length]); k++; } }
  return PEOPLE;
}
/** Who a number is. Numbers from before everybody had their own meant one of the first ten, and still do. */
export const person = v => byV.get(code(v)) ?? PEOPLE[Math.floor(v * 7919) % 10];
export const named = name => byName.get(name);
/** A shuffled copy. The same seed gives the same order. */
export function shuffle(list, seed) { const a = [...list]; let s = (seed * 2654435761 + 1013904223) >>> 0; const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** Gives everyone standing about an identity, no two the same. `folk` comes with those most likely to be met first, and the people written out go mostly to them.
 *  `always` are somewhere every day, spread along the way. Children don't sit in the row of those meditating. */
export function deal(folk, seed, always = []) {
  const open = folk.filter(f => !f.party), taken = new Set(folk.filter(f => f.party).map(f => person(f.v).i)), known = shuffle(PEOPLE.slice(0, PEOPLE.written).filter(p => !taken.has(p.i) && !always.includes(p.name)), seed), rest = shuffle(PEOPLE.slice(PEOPLE.written), seed + 1), must = shuffle(always.map(named).filter(p => p && !taken.has(p.i)), seed + 2), give = (f, p) => { f.v = p.v; f.size = p.size; };
  const talk = open.filter(f => !f.calm), left = new Set(open); must.forEach((p, k) => { const f = talk[Math.floor((k + .5) / must.length * talk.length)]; if (f && left.delete(f)) give(f, p); });
  // As many of the written people as will go round, but never a wall of them at the start and nobody after
  const share = Math.min(.8, Math.max(.6, known.length / (left.size || 1))); let owed = 0; for (const f of left) { owed += share; let p; if (owed >= 1 && known.length) { owed -= 1; const i = f.calm ? known.findIndex(q => q.size > .8) : 0; p = known.splice(Math.max(0, i), 1)[0]; } else p = rest.pop() ?? known.pop(); if (p) give(f, p); }
}
/** Someone to sit beside on a lift, by chance, other than those given */
export function stranger(not, r = Math.random) { for (;;) { const p = PEOPLE[Math.floor(r() * (r() < .75 ? PEOPLE.written : PEOPLE.length))]; if (!not.has(p.name) && p.size > .8) return p; } }
