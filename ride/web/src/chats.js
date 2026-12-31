// Conversations on the lift that anyone may have. They come in this order, whoever is beside you, and begin again once all have been heard: some are one story, told in parts by different people.
// The same file is in ride/ and sugarloaf/.
// a|what they say|a reply|where it leads|another reply|where that leads. A line with no replies is the last. A blank line begins another conversation.
const ALL = `
a|Have you met the dog yet? The one with its own lift pass?|A dog has a pass?|b|I think I’ve seen it.|c
b|Season pass. Photo and everything. It’s sitting up very straight in the photo.|Whose dog is it?|d|Who paid for it?|e
c|Brown ears, looks like it’s late for something?|That’s the one.|f|Mine was mostly white.|g
d|That’s the thing. Everybody thinks it’s somebody else’s.
e|Nobody will say. The ticket office goes very quiet if you ask.
f|It’ll be on its way to lunch. It has lunch at two places.
g|Then there’s two of them. Oh, I’m going to be thinking about that all day.

a|I got woken up at five this morning by a man called Gerald.|Do you know him?|b|Was that on purpose?|c
b|I do now. He’d got the wrong door. He’d got a flask, too, so I let him explain.|What was he doing up?|d|Good flask?|e
c|Not on mine. He was meant to be waking his brother.|Did he find him?|f|So what did you do?|g
d|First tracks. He’d promised his brother. His brother’s in a different hotel.
e|Very. Tomato soup. At five in the morning. I’ve never felt so looked after.
f|Different hotel. Different town, I think. Gerald’s not a details man.
g|Got up. You can’t go back to sleep after a Gerald.

a|If you see a red ski pole, just the one, will you tell someone?|Is it yours?|b|Tell who?|c
b|No, I’ve got the other one. I mean I found the other one. I’m looking for the person.|How did you find it?|d|Couldn’t you hand it in?|e
c|Anyone. Word gets about on a lift. That’s how I heard about the soup.|What about the soup?|f|I’ll pass it on.|g
d|Standing up on its own in the middle of a run. Like it was waiting for a bus.
e|I tried. They’ve got a barrel of single poles. It’s the saddest barrel I’ve ever seen.
f|There isn’t any today. You’re welcome.
g|You’re a good person. I could tell by how you sat down.

a|What’s the best thing you’ve eaten on a mountain?|A sandwich, probably.|b|Snow.|c
b|It’s always a sandwich. The same sandwich at home is nothing. Up here it’s an event.|Why is that?|d|What’s in yours?|e
c|Honest. I respect that. Fresh, or off a glove?|Fresh.|f|Off a glove.|g
d|Height, I think. And having nearly died slightly.
e|Cheese and more cheese. I made two so that I could tell people I’d brought a spare.
f|A purist. Good.
g|You get a bit of the glove as well, that way. It’s practically a stew.

a|I’m going to tell you something and I’d like you not to laugh. I’m scared of heights.|You’re on a lift.|b|I’m not laughing.|c
b|I’m aware of the lift.|Why do you do it?|d|Shall I keep talking?|e
c|Thank you. You’re the first one all week.|Does it get better?|f|What helps?|g
d|Because the bit at the top’s worth it. I just wish they’d put the top at the bottom.
e|Please. Anything. Tell me about your kitchen.
f|Every time, by about one per cent. I’ve worked out I’ll be fine in March.
g|Looking at my knees. I know them very well now. They’re good knees.

a|I’ve been trying to learn one new word every time I ride up.|What’s today’s?|b|How many have you got?|c
b|Apricity. It’s the warmth of the Sun in winter.|There’s a word for that?|d|Use it in a sentence.|e
c|Two hundred and six. I’ve used four of them.|What’s today’s?|b|Which four?|f
d|There is, and almost nobody’s used it in four hundred years. Seems a waste. We’ve got plenty of it.
e|“Is there any apricity on your side?” See? It just slots in.
f|“Fettle”, “gloaming”, “kerfuffle”, and one I used by mistake at a funeral.

a|Someone’s built half a snowman up top. Only the top half.|Where’s the bottom half?|b|Maybe it’s sinking.|c
b|That’s what I said. Everybody just walks past it like it’s normal.|Did you look for it?|d|Is he all right?|e
c|Oh, I don’t like that at all.|Or climbing out.|f|Sorry.|g
d|I had a bit of a dig round. A man asked if I’d lost something. I said, “Not me.”
e|He looks fine about it. Better than I would.
f|That’s better, actually. That’s a completely different story. Good for him.
g|It’s all right. I’ll go and give him a scarf. It’s the least I can do.

a|Quick question. Which is worse, cold hands or cold feet?|Hands.|b|Feet.|c
b|Interesting. You can put hands somewhere, though.|Where?|d|That’s true. Feet, then.|c
c|That’s right. You can’t do anything about a foot. It’s just down there on its own.|What do you do?|e|Who else have you asked?|f
d|Pockets. Armpits. A friend, if you know them well enough.
e|I wiggle my toes and think about toast. It’s about sixty per cent toast.
f|Everybody. It’s eighty-one feet, forty hands, and one man who said “ears”.

a|I was going to propose at the top today.|Was?|b|Congratulations!|c
b|I’ve left the ring in the car. It’s in the ashtray, so that I’d remember it.|Can you go back?|d|Ask anyway.|e
c|Not yet. The ring’s in the car park. I’m not.|So ask without it.|e|Where’s the other person?|f
d|I’ve been back twice. The second time I came up again with a sandwich.
e|Just ask? With nothing? …You know, that’s quite good. That’s braver. I might do that.
f|Two chairs behind us. Don’t turn round. You turned round.

a|They’ve put the dog on the map. Did you see?|Which dog?|b|On the trail map?|c
b|THE dog. The one with a pass. Lunch in two places.|Oh, that dog.|c|Where on the map?|d
c|Somebody drew it on the one by the lift, in pen. It’s very good. It’s got the ears.|Who drew it?|e|Will they clean it off?|f
d|Halfway up, looking down at everybody. Which is exactly where I saw it.
e|Nobody saw. It was there in the morning. Same as the dog, really.
f|A man came out with a cloth, looked at it for a bit, and went back in.

a|Do you ever talk to yourself on the way down?|All the time.|b|No. Do you?|c
b|Oh, good. What do you say?|“Turn. Turn. Turn.”|d|Mostly just noises.|e
c|I do the commentary. “And here she comes. Nobody expected this. Least of all her.”|Do you win?|f|Out loud?|g
d|I say that as well! It doesn’t help, but it’s nice to be told.
e|Mine’s “whoop”, but nervous. Like asking a question.
f|I’ve had a very strong season, yes.
g|I didn’t think so. Then a man clapped.

a|I’ve got one job at home and it’s the bins. Up here I’ve got none.|Who’s doing the bins?|b|Sounds perfect.|c
b|…Oh no.|They’ll keep.|d|Could you ring someone?|e
c|It was. And then just now I thought about the bins.|Sorry.|f|Think about something else.|g
d|They will keep. That’s the trouble with them.
e|My neighbour. He’d love it. He’s been waiting years for me to miss a week.
f|It’s not you. They were always going to find me.
g|Trees. Trees. Trees. Tree with a bin behind it. No good.

a|I saw a fox this morning, before the lifts opened.|What was it doing?|b|Lucky.|c
b|Listening. It stood there with its head on one side, and then went straight in, nose first. Just the tail left.|Did it catch anything?|d|I’d like to have seen that.|e
c|I know. I nearly didn’t get up. I had one foot out of bed for about ten minutes.|What was it doing?|b|I know that foot.|f
d|No. It came up, shook its head, and looked round to see who’d noticed. I looked away.
e|Six o’clock, by the trees. Bring something hot. Don’t bring Gerald.
f|It’s the longest journey of the day. After that it’s all downhill.

a|My daughter says I’m not allowed to say “back in my day” any more.|What happened back in your day?|b|What do you say instead?|c
b|Oh, I’d love to, but I promised.|I won’t tell her.|d|Fair enough.|e
c|“Previously.” It’s the same thing, but it sounds like television.|Go on, then.|d|That’s clever.|f
d|Previously, the lift was a rope, and the rope was always wet, and nobody had elbows by the end of the day.
e|You’ve got a daughter as well, haven’t you? Or you are one.
f|She said that too. Then she said I wasn’t allowed that one either.

a|I’ve found the person with the red pole.|I heard about that!|b|What red pole?|c
b|Word gets about, doesn’t it? He’d been going down with one pole for four days.|Didn’t he want it back?|d|Was he pleased?|e
c|There was one on its own in the snow, and somebody’s been asking everyone for the other half.|And you’ve got him?|d|That’s kind of them.|f
d|He says he’s better with one. He says his other arm’s been set free.
e|He cried a bit. Then he said it was the wind. There wasn’t any wind.
f|People are, up here. I think it’s the hats. Nobody looks important in a hat.

a|What do you do when you’re not here?|I work.|b|I try to get back here.|c
b|Do you like it?|Most of it.|d|Not today.|e
c|That’s the right answer. I’ve got a picture of this lift on my desk.|Of the lift?|f|Does it help?|g
d|Most of it’s very good. I’ve got about a third of mine, and I’m thought of as lucky.
e|No. Well. Nobody up here’ll ask you for anything. I might ask for a crisp.
f|The view’s in all the brochures. Nobody photographs the bit where you’re on your way.
g|On Mondays. By Thursday I’ve started to resent it.

a|Do you think the trees mind us?|I don’t think they’ve noticed.|b|The skis, or the talking?|c
b|That’s what I hope. Some of these take a year to grow as much as my thumb.|Is that all?|d|They’re in no hurry.|e
c|The talking. All day long, “did you see me”, “did you see me”.|They’ve seen worse.|f|Did they?|g
d|It’s cold and the wind’s awful and they do it anyway. I complain if the bus is late.
e|No. I tried leaning on one to see if I’d catch it.
f|True. They were here for the eighties.
g|See me? One of them did. I left a bit of jacket on it.

a|I bet my brother I could get to the bottom without turning left.|Did you?|b|Why left?|c
b|I got to a bottom.|Which one?|d|What did you win?|e
c|He said I couldn’t turn right. So it wouldn’t have proved anything otherwise.|Did you make it?|b|Is he older?|f
d|I had to ask. A lady gave me a lift back in a van. She’d got goats.
e|A sandwich. I’d already eaten it by then. I was gone for three hours.
f|By eleven minutes. He’s never once let it go.

a|Gerald’s found his brother.|Who’s Gerald?|b|Finally!|c
b|You’ve not met Gerald? Tall, flask, knocks on the wrong door. Everybody’s met Gerald.|Not yet.|d|Where was the brother?|c
c|He’d been looking for Gerald. They’d been going up and down on opposite sides for two days.|How did they meet?|e|Were they pleased?|f
d|You will. It’ll be early.
e|On this lift. One was getting off as the other got on. They waved. It took them another hour.
f|They shook hands. Then they had an argument about soup.

a|If you could be anywhere right now, where would you be?|Here.|b|Somewhere warm.|c
b|That’s annoying. I had a follow-up question and everything.|Ask it anyway.|d|Where would you be?|e
c|I went somewhere warm once. I lay down. After an hour I thought, “Now what?”|That’s the point.|f|What did you do?|g
d|“And what’s stopping you?” It doesn’t really work, does it? You’ve ruined it. Well done.
e|About three minutes ahead of this, getting off without falling over.
f|So I’m told. I’m not good at it. I’d need a slope.
g|I went up and down the hotel stairs. I timed myself. I met a very nice cleaner.

a|My instructor says I’m thinking too much.|What do you think about?|b|How do you stop?|c
b|What my instructor said.|Ah.|d|Try singing.|e
c|Stop skiing, or stop thinking? I can’t do either.|Both at once?|f|Hum something.|e
d|Yes. We’ve both noticed. She’s gone for a lie-down.
e|Oh, that’s good. You can’t panic and hum. There isn’t room. I’ll be the one going past in a waltz.
f|That’s called falling over. That I can do.

a|I’ve a theory about goggles. Do you want it?|Go on.|b|Is it long?|c
b|Everybody’s nicer in them. You can’t see who’s cross, so you assume they’re not.|I’m not cross.|d|Try them at work.|e
c|It’s one sentence. I’ve been saving it for someone with a good seat.|Go on, then.|b|You sat next to me.|f
d|See? I’d never have known. I’d been assuming it, though.
e|I did. For a whole meeting. It went very well. I’ve been asked to go on some leave.
f|So it was your seat all along. That’s how theories get started.

a|Somebody’s given the half snowman legs.|There’s half a snowman?|b|Where did they get legs?|c
b|There WAS. Top half only, up to here, very calm. Somebody gave him a scarf.|And now he’s got legs?|c|I’d have liked to see that.|d
c|They built them about ten metres away. Sitting down. With boots.|Ten metres away?|e|Whose boots?|f
d|You still can. You just have to look in two places now.
e|I think he’s meant to be on his way over. It’s the most hopeful thing I’ve ever seen.
f|Nobody knows. But there’s a man in the café in his socks, and he’s not said a word.

a|I’m learning the names of the clouds.|What’s that one?|b|Why clouds?|c
b|That’s a “grey one”. I’m only on chapter one.|What’s in chapter two?|d|I’d have said that too.|e
c|I did birds first. They kept leaving.|And clouds don’t?|f|What’s that one?|b
d|I’ve had a look ahead. It’s “more grey ones, but higher”.
e|You’re a natural. It took me a week.
f|They do. But they’re not rude about it.

a|Did you sleep all right?|Very well, thanks.|b|Not really.|c
b|Isn’t it good, up here? I went out like somebody’d pulled the plug.|Must be the air.|d|Any dreams?|e
c|Neither did I. There’s a pipe in my room that’s working something out.|What’s it saying?|f|You could move rooms.|g
d|They ought to sell it. I’d buy a bag of it for the kitchen.
e|I was skiing, and I was very good at it. I was quite disappointed by breakfast.
f|Knock, knock, long pause, knock. I got up in the end and knocked back. It stopped. I felt awful.
g|I offered. They gave me the room it goes to.

a|Is it me or is everybody taller today?|It’s you.|b|It’s the boots.|c
b|Fair. I’ve been sitting down a lot. It’s been that sort of day.|Falling?|d|A rest does you good.|e
c|That’s it! That’s what it is! I’m still in my shoes!|On a ski lift?|f|Where are your skis?|g
d|I prefer “stopping early”.
e|That’s what I told the instructor. He said the lesson was only an hour.
f|I only came up for the café. Nobody asked. I think they were being polite.
g|Someone’s minding them. I should really have asked their name.

a|They’ve found out who pays for the dog’s pass.|No! Who?|b|What dog?|c
b|All of us. It’s ten pence on every hot chocolate. It’s been on the receipt for years.|Under what?|d|Nobody noticed?|e
c|The brown one with the late look about it. Lunch in two places. Honestly, you have to start looking down.|And who pays?|b|I’ll keep an eye out.|f
d|“Mountain operations.” I’ve never been so proud of a receipt.
e|One man did. He asked for his ten pence back. Then the dog walked in.
f|Do. It’ll have seen you already.

a|I’ve been coming here with the same three friends for twenty years.|Where are they?|b|What’s the secret?|c
b|One’s at lunch, one’s asleep, and one’s up ahead pretending she’s not racing me.|Are you racing her?|d|Which one’s got it right?|e
c|We don’t ski together. We ski at the same time.|And afterwards?|f|That’s wise.|g
d|Certainly not. I’m eleven seconds behind, but I’m certainly not.
e|It changes. At four o’clock it’s always the one at lunch.
f|We tell each other about it, all at once, and nobody listens. It’s wonderful.
g|It took a few years. There was an incident with a map.

a|I only started this week. Can you tell?|Not at all.|b|A little bit.|c
b|You’re kind. I got on this lift backwards.|It still counts.|d|How did you turn round?|e
c|Was it the helmet? Somebody said it’s on the wrong way.|It’s fine.|f|It’s a bit on the wrong way.|g
d|That’s what the lift man said. He said it quite slowly.
e|Bit by bit. I’ve been meaning to say, that’s your sleeve I’ve got hold of.
f|Oh good. I can’t see very much, but I thought that was the snow.
g|That does explain the view. …Oh! It’s lovely here!

a|What’s the first thing you’ll do when you get home?|Bath.|b|Plan the next one.|c
b|Correct. How hot?|Too hot.|d|Sensible.|e
c|Oh, you’ve got it badly. I’ve got a calendar just for that.|What’s on it?|f|Is there a cure?|g
d|There’s no other kind. You should come out of it looking like you’ve heard some news.
e|Hmm. I’ll not judge. But I’ll think about it later, in mine.
f|This. And then some squares. And then this again.
g|There’s summer, but it doesn’t last.

a|I lost a glove up here in 2009. I still look for it.|What colour?|b|You could let it go.|c
b|Green. Left hand. It’ll be a bit faded now.|I’ll keep an eye out.|d|Do you still have the right one?|e
c|I could. But what would I look at on the way up?|The view?|f|Fair point.|g
d|Thank you. That’s forty-four people now. It’s practically a search party.
e|In my pocket. I bring it along, in case they’d want to see each other.
f|That IS the view. I’ve been all over it. I know every inch of the place, thanks to that glove.
g|I found a very nice hat, once, looking for it. So it owes me nothing.

a|Can I practise something on you? It’s a speech. It’s for a wedding.|Go on.|b|Whose wedding?|c
b|“I’ve known the groom since he was taller than me.” That’s as far as I’ve got.|I like it.|d|Is he shorter now?|e
c|My friend’s. He asked her at the top of this mountain, with nothing in his hands. The ring was in an ashtray.|I think I met him.|f|Did she say yes?|g
d|Do you? Good. I might stop there. Then there’s more time for cake.
e|No, he’s still taller. I hadn’t thought it through. This is very helpful.
f|Everybody did! He told the whole lift! She was two chairs back, she heard the lot.
g|Before he’d got to the end. He finished it anyway. He’d been practising.

a|I’m not cold. I just want that on record.|Your lips are blue.|b|Noted.|c
b|They’re always this colour.|Are they?|d|Have my spare gloves.|e
c|If anybody asks, you’ll say I looked warm.|Very warm.|f|Who’s asking?|g
d|They will be if this carries on.
e|I couldn’t. …Are they the ones with the lining? …I could.
f|“Glowing”, if you can manage it.
g|My mother. She’s sixty miles away and she already knows.

a|Do you name your skis? Or your board? People do.|No.|b|Of course.|c
b|Nor me. That’d be silly.|You do, don’t you?|d|What would you call them?|e
c|Oh, thank goodness. Mine are Margaret and The Other One.|Why The Other One?|f|Which is better?|g
d|Kevin. Please don’t tell anyone.
e|I haven’t thought about it. Brenda. And Brenda’s sister. But I’ve not thought about it.
f|She knows what she did.
g|Margaret. She goes where I look. The Other One’s got interests of her own.

a|I read that no two snowflakes are the same. Who’s checking?|Nobody.|b|You could start.|c
b|So there might be two. There might be two on your sleeve.|I’ll have a look.|d|They’ve melted.|e
c|I did, one winter. I got to thirty. They kept turning into water.|Any the same?|f|Thirty’s a lot.|g
d|Don’t tell me. I’d have to write to somebody.
e|That’s exactly how they get away with it.
f|Eleven and twenty-six were very close. I still think about it.
g|It is when they’re that small and you’re that cold.

a|The snowman’s gone.|The one with the legs?|b|Melted?|c
b|Both halves. There’s just footprints, starting where the boots were.|Going where?|d|Somebody moved him.|e
c|No! It’s been freezing. And there’s footprints. From where his legs were.|Going where?|d|That’s not possible.|f
d|To the café. And the man in there’s got his boots back.
e|That’s what the grown-ups are saying, yes.
f|I know. I bought him a hot chocolate, just in case. It was gone when I came back.

a|If this lift stopped, what would you want to have in your pocket?|Chocolate.|b|A book.|c
b|I’ve got some. It’s been in there a while. It’s taken the shape of my keys.|I’ll have a bit.|d|Keep it for later.|e
c|Which one? You’ve only the one pocket. Think.|A long one.|f|Whichever I’ve got.|g
d|There you go. You’ve got the front door. I’ll have the shed.
e|It IS later. It’s been later since about 2019.
f|Sensible. Twice as warm, too. You can sit on the bits you’ve read.
g|I’d be stuck with a manual for a dishwasher. I’d know it by heart, though.

a|Do you know what I like? That nobody’s asked me how I am.|How are you?|b|I was about to.|c
b|Oh! I’m all right, actually. I hadn’t checked.|Good.|d|Take your time.|e
c|You can. You’ve got a kind sort of helmet.|How are you, then?|b|I’ll leave it.|f
d|It is, isn’t it? Thanks. How are you? You don’t have to say.
e|It’s been a long year. But it’s a short lift, and I’m glad it’s this one.
f|Thank you. That’s better than being asked.

a|Gerald’s brother’s started waking people up as well.|What, for company?|b|At the right doors?|c
b|He says it’s the only time of day he and Gerald agree on.|Has he woken you?|d|Has he got a flask?|e
c|No, but he apologises first, so it’s much nicer.|Has he woken you?|d|How many people so far?|f
d|Twice. I’ve started leaving a mug out.
e|His own. Mushroom. They don’t speak about it.
f|Nineteen. We all went up together this morning. In the dark. It was the best run of my life.

a|What would you call a trail, if they let you name one?|After myself.|b|Something frightening.|c
b|Good. Honest. People falling down you for a hundred years.|On second thoughts.|d|I’d be all right with that.|e
c|Frightening’s been done. I’d go for “Quite Nice”.|Nobody’d ride it.|f|Is it steep?|g
d|You could have a bench. Benches are safer.
e|“I came off on you this morning.” “Everybody does.” You’d get used to it.
f|And that’s how you keep it quite nice.
g|Vertical. I’d want people to be able to say, “I nearly died on Quite Nice.”

a|I’ve been told I’m a bad influence.|Who by?|b|On who?|c
b|My sister. I told her son that lunch is a kind of run.|Is it?|d|How did that go?|e
c|My nephew. He’s nine. He’s started saying “let’s see” when he means no.|That’s useful.|f|You must be proud.|g
d|You start high up, you go down it quickly, and you’re sorry when it’s over.
e|He’s had four runs today and it’s not even two o’clock.
f|I didn’t teach him it. I just did it to him for nine years.
g|I am. Don’t tell his mother. She’s on the next chair, with a list.

a|The red pole’s back.|Back where?|b|The other one?|c
b|In the same spot. Standing up on its own. The man with one pole put it there himself.|Why?|d|Is anyone using it?|e
c|The same one. He took it back to where it was found and stood it up again.|Why?|d|Good for him.|f
d|He says that when he saw it there he knew somebody’d been looking for him. He thought other people might like that.
e|People tap it on the way past. For luck. I’ve done it. I’ve had a very good day.
f|There’s a glove on the top of it now. Green. Left hand. Somebody’s going to be very happy.

a|This is my last run of the trip.|Make it a good one.|b|One more after this?|c
b|I’d rather make it a slow one.|Stop halfway.|d|That’s a good one.|e
c|That’s what I said on the last two.|Third time lucky.|f|Nobody’s counting.|g
d|I will. I’ve got half a biscuit for exactly that.
e|Is it? Then I’ve got it sorted. I’m very good at those.
f|Then it’s settled. You’re a terrible person to sit next to. Thank you.
g|My lift home is. She’s flashing her headlights. I’m going to pretend it’s lightning.
`;
// Told only by some people (`few` in people.js)
const SOME = `
a|My uncle’s been working on the same block of stone for thirty years.|What’s it going to be?|b|Is he a sculptor?|c
b|Smooth. That’s all. Smooth on every side, and true.|That can’t take thirty years.|d|How close is he?|e
c|He’s in insurance. The stone’s for the evenings.|Thirty years, though.|d|Is he nearly done?|e
d|I said that. He said it isn’t really about the stone.
e|There’s one corner left. He says there’ll always be one corner left.

a|You look like someone who travels.|I do, a bit.|b|Which way do you mean?|c
b|I wondered. Which way do you go, as a rule?|West to east.|d|Wherever the snow is.|e
c|There’s only the one, really. Toward the light.|Then I do.|d|I just follow the signs.|e
d|I thought so. I’ll say no more. It’s very nice to meet you.
e|That works too. You’d be surprised how many people end up in the same place.

a|There’s a hut up there where a man stands outside the door all evening.|In this cold?|b|What’s he doing?|c
b|I asked him. He says it’s warmer than it looks, and somebody has to.|Who’s inside?|d|How do you get in?|e
c|Making sure, he says. I said, of what? He said, exactly.|Who’s inside?|d|How do you get in?|e
d|Friends of his. One long table, and nobody’s allowed to bring up politics or religion. I’d pay for that.
e|I knocked three times and somebody knocked three times back. Then there was soup.

a|A friend of mine went out every first Tuesday for twenty years and never said where.|Didn’t you ask?|b|Weren’t you worried?|c
b|In the end. He said, I’ve been waiting twenty years for you to ask.|Couldn’t he just tell you?|d|So where was it?|e
c|He always came home in a good mood, with leftovers. I let it go.|What sort of leftovers?|f|Didn’t you ever ask?|b
d|He can’t bring it up. You have to. It’s the only rule he’s ever told me.
e|Dinner, mostly. And being a bit better than last month. I go on Tuesdays as well now.
f|Beans. Always beans. And a very good ham.
`;
/** In the same form as those in tales.js: {a: [line, reply, next, reply, next], …, f: last line} */
const read = text => text.trim().split(/\n\s*\n/).map(t => Object.fromEntries(t.split('\n').map(l => { const [k, ...q] = l.split('|'); return [k, q.length > 1 ? q : q[0]]; })));
export const CHATS = read(ALL), FEW = read(SOME);
/** The next one not heard yet. `heard['*']` counts them, and is kept between visits. Some people have their own to tell first. */
export function chat(heard, few) { const own = few && (heard['+'] ?? 0) < FEW.length, k = own ? '+' : '*', l = own ? FEW : CHATS, n = heard[k] ?? 0; heard[k] = n + 1; return l[n % l.length]; }
