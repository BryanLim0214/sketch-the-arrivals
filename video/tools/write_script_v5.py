"""Script v8 (2026-11-30): Dr. Kumar as recurring beginner co-host (calls him "Lim"), no jargon ("round" not "epoch",
"points" not "percentage points"), more explanation beats, up to ~14 min. Writes video/script.py."""
import re
from pathlib import Path

P = Path(r"E:\DistributedDatabaseProject\video\script.py")
src = P.read_text(encoding="utf-8")
head = src[:src.index("SCENES = [")]
spoken = src[src.index("SPOKEN = ["):]

S = []
def add(id, rubric, speaker, text):
    S.append((id, rubric, speaker, " ".join(text.split())))

B, K = "bryan", "priyanka"

add("hook", "title", B, """A library has thirty-two rooms, and one clerk at the front desk.
The clerk can't search every room, so the clerk checks each room's note, and sends you to the two best matches.
Then a pile of new books lands in room seventeen. Its note is old.
Ask about something new, and you get sent somewhere else. The answer was in the building. You never saw it. Nothing was wrong with the book. The problem was the note telling you where to look.
So: can search find new information, without sending more data over the network?""")
add("title", "title", B, """I'm Panhapiseth Lim, from The University of Texas Permian Basin, and this is my final project:
Sketch the Arrivals, Not the Shards. Stick around: by the end, you'll see why many fifty-byte messages can beat a few twenty-five-kilobyte ones.""")
add("kumar_intro", "title", K, """And I'm Doctor Kumar. Lim, I'll stop you whenever it gets too technical.""")
add("vectors", "design", B, """Deal. Now let's trade the library for the real thing. Modern search matches meaning, not exact words.
A model turns each passage into a list of three hundred eighty-four numbers, called a vector.
Think of it as GPS coordinates for meaning: similar ideas land close together, and a question's best answers are its nearest neighbors.
Our data is MS MARCO: real questions people typed into Microsoft's Bing, plus web passages that answer them. This map shows a sample.""")
add("shards", "design", B, """Big systems split these points into groups called shards. We use thirty-two: those are the rooms.
A central coordinator plays the clerk, and searches only two shards per question.""")
add("summary", "design", B, """To pick them, it keeps a summary of each shard: sixteen points marking where its data sits. That's the clerk's note.
It compares the question with every summary, searches the two closest shards, and merges their answers into a top ten. The note only helps choose a room; searching inside the room finds the actual passages.""")
add("stale", "goals", B, """But new passages keep arriving: about a thousand every round. A round is one cycle: new passages land, then two hundred questions arrive.
Shards can search them right away, but the summaries still describe the old shards,
so questions about new content go to the wrong shards.
How do we score that? Recall is the share of a question's ten best matches that we actually return.""")
add("kumar_recall", "goals", K, """So it's like a test score, Lim? How many of the ten best matches you got back?""")
add("recall2", "goals", B, """Exactly. And recent recall only counts answers that arrived in the last two rounds.
Four new answers, one returned: twenty-five percent. So it asks: are we finding the good answers that just showed up?""")
add("kumar_bytes", "goals", K, """Then why not just update every note, every round, Lim?""")
add("bytes", "goals", B, """Bytes: the data we send over the network. One summary is about twenty-five kilobytes.
Refreshing all thirty-two costs more than answering all two hundred questions in the round.
So maintenance gets a fixed allowance: the bytes of two, four, or eight summaries. A message counter checks every method, so each one has to decide what's worth sending.""")
add("goals", "goals", B, """So: notes go stale, and fresh notes cost bytes. That gives this project four goals. One: keep new passages findable within a fixed byte budget.
Two: spend those bytes mainly on new passages, not whole shards.
Three: test fairly, with the plan written first.
Four: show where it helps, and where it doesn't.""")
add("kumar_survey", "survey", K, """Surely someone already fixed stale notes, Lim?""")
add("survey_intro", "survey", B, """Five recent papers each solve part of it.""")
add("survey_1", "survey", B, """SPFresh keeps a large searchable collection fresh
by updating parts of it in place, instead of rebuilding. It beat rebuilding on speed and accuracy, using about one percent of the memory at peak.
But it runs on one machine, with no room notes to go stale.""")
add("survey_2", "survey", B, """DeDrift handles drift: the center points of each group go stale as uploads change.
Updating them almost removed the accuracy loss, up to a hundred times faster than a rebuild. That's our problem in miniature.
But DeDrift's search structure sees every passage's numbers. Our coordinator sees only summaries, and every update costs bytes.""")
add("survey_3", "survey", B, """Gottesbüren and colleagues route queries, choosing rooms for questions, using a small sample from each shard.
They reach up to one point seven two times more queries per second than the best competitor, at ninety percent recall.
It's the closest vector-search work to ours. But the shards and the sample are built once, on data that never changes.""")
add("survey_4", "survey", B, """LIRA learns which parts of the data hold a question's nearby matches,
so each query searches only where it needs to. It improved the balance of accuracy and speed.
Like our coordinator, it picks where to search. But it's trained ahead of time, on data that doesn't change.""")
add("survey_5", "survey", B, """RaBitQ compresses a vector to one bit per number, with a proven limit on its error,
and clearly beat the usual method. We borrow its idea for the tiny messages you'll see soon.
But it was built to shrink a search structure, not to send network messages.""")
add("survey_gap", "survey", B, """So among these five, freshness work stays inside one machine, and routing work assumes data that never changes.
To our knowledge, no one had compared note updates, extra searches, full copies of new vectors, and tiny sketches under one byte allowance.
That's the gap this project takes on.""")
add("insight", "design", B, """Our earlier study tested the classic answers: refresh a few summaries, send hard-to-route questions to a third shard,
or push copies of new vectors to the coordinator. None was best everywhere. But there's a mismatch.
A summary describes a whole shard, but every miss we care about is one new passage. So point at the arrivals instead:
in library terms, sticky notes on the new books, instead of rewriting the whole room's note.
You don't need a whole new description of a room to flag one promising book. Sketch the arrivals, not the shards.""")
add("kumar_sketch", "design", K, """Hold on, Lim. What exactly is a sketch?""")
add("sketch", "design", B, """A tiny fingerprint of one new passage. First, the shard rotates the vector at random, like shuffling it. Every machine builds that same rotation from one shared number, a seed,
so it never has to be sent. Then it records only whether each number is positive or negative: one bit each.
Forty-eight bytes, plus a two-byte scale number: fifty bytes. That's nearly five hundred times smaller than a summary. From a sketch alone, the coordinator can roughly estimate a match. The sketch is a clue about where to look, not the passage we return.
In a test with twenty thousand new passages, the top estimate was a true top-ten match for ninety-eight percent of questions.""")
add("architecture", "design", B, """The design is called sketch-triggered search: STS.
Each round, a quarter of the budget goes to sketches of the newest passages. At a budget of four summaries, that's four hundred ninety-one sketches: about half of each round's new passages.
The rest pays for extra searches. A question first searches its usual two shards, and the score of its tenth-best answer sets the bar.
Only a passage that beats that bar can change the top ten.
So, for every shard it skipped, the coordinator estimates how far that shard's best sketch beats the bar.
The strongest get an extra search, up to two per question, if their lead clears a cutoff, set from last round so the extra searches last the whole round.
STS never sees the true answers. We also built two hybrids: STS plus R and STS plus A.""")
add("kumar_hybrids", "design", K, """Plus R, plus A? What's the difference, Lim?""")
add("hybrids", "design", B, """Both add note refreshes on top of the sketches. STS plus R refreshes one summary every round, no matter what: the shard with the most new passages.
STS plus A refreshes only when the sketches say it will save more than it costs.""")
add("impl", "implementation", B, """Now, the implementation, in Python.
Faiss, a search toolkit, builds the shards and the answer key we grade against, and each shard runs a fast search structure called HNSW.
A message bus counts every maintenance byte, and stops any method that overspends.
Here's the real sketch code: rotate, keep the signs, keep one scale. And here's the decision rule.
Twenty-nine automated tests check the pieces.""")
add("example", "implementation", B, """Here's plain STS in a real run. Round nineteen.
A real question: how long does chicken tortilla soup last in the fridge? All ten of its true answers came in this round.
Its usual route goes to shards one and ten, which hold none of them.
But sketches from shards thirty and thirty-one beat the bar by enough to clear the cutoff.
Two extra searches later, nine of the ten are back.
Recent recall: zero percent before, ninety after.""")
add("setup", "implementation", B, """To test it fairly, we built fourteen scenarios. In two, each new passage joins the shard with the closest topic.
In twelve, new passages pour into one or eight busy shards, as a steady mix or a brand-new topic, at three budgets.
Twelve methods from our earlier study return unchanged. We tuned STS on two practice runs,
then locked the rules before five separate test runs, like calling your shot. And in each scenario, STS faces whichever rival did best there, picked after the fact, which favors the rivals.""")
add("results", "implementation", B, """STS plus R, the version we picked before testing, beat the best rival on recent recall in eleven of fourteen scenarios,
even after accounting for uncertainty. On average the gain was six point four percentage points of recent recall, and up to twenty-four point six. Percentage points are just the difference between two percentages.""")
add("kumar_big", "implementation", K, """Lim, is twenty-four points a lot?""")
add("results2", "implementation", B, """In that best case, a new topic lands in one shard at the biggest budget.
The best rival reaches twenty-eight point six percent. STS plus R reaches fifty-three point two: nearly double. Fewer new answers slip past.
The three misses, all at the smallest budget, were slightly ahead, but too close to rule out chance.
And remember updating every note, every round? STS plus R beat that too, in thirteen of fourteen, on a quarter to a sixteenth of the bytes.""")
add("cost", "implementation", B, """But there's a cost. Its every-round refresh spends bytes even when new data is a random mix, where a fresh note doesn't help. On overall recall, counting all ten answers, STS plus R trailed the best rival by up to two and a half points,
and held within one point in only nine scenarios. STS plus A is more balanced.
It beat the best rival on recent recall in twelve scenarios, and stayed within one point overall in thirteen. Based on these results, that's the version we recommend. It keeps the gains on recent answers, while staying close on the full set.""")
add("cameo_q", "implementation", K, """Lim, quick question. You also added extra searches.
How do you know the gain comes from the sketches, and not just from searching more?""")
add("cameo_a", "implementation", B, """Good question. After the main results, we added a control, a test built to check exactly that: same refresh, same budget split and cutoff rule,
but it picks its extra searches by how close the second- and third-best shard scores are, not by sketches.
It trailed STS plus R on recent recall in all fourteen scenarios, by seven point three points on average.
And plain STS beat an untuned version that spends half its budget on full copies of new vectors, in all fourteen.
Many cheap pointers aimed better than a few exact ones.""")
add("kumar_limits", "limits", K, """So when doesn't it help, Lim?""")
add("limits", "limits", B, """At eight hundred questions per round, extra searches spread too thin, and STS plus R only ties.
When one shard swallows a whole new topic, at the two smaller budgets, sketches alone fall behind, because one refresh reroutes every question about it.
That's why the hybrids matter. And this is a simulator, a model of a real system: one dataset, one model for turning text into numbers, and practice runs that share its data.
It counts bytes, not network delay, and leaves some costs uncharged, like coordinator memory and extra shard work.""")
add("cameo_end", "conclusion", K, """So, Lim, in one sentence?""")
add("conclusion", "conclusion", B, """Cheap pointers to new passages usually beat exact descriptions of whole shards.
Back in our library: sticky notes on the new books beat rewriting every room's note.
This project contributes sketch-triggered search and its hybrids, a fair fourteen-scenario test,
and a map of where sketches pay off.""")
add("future", "conclusion", B, """Next: more new data per round, more shards and datasets, and real network delay.
Also faster sketch checks, and sketches that expire once a refresh covers them.""")
add("thanks", "refs", B, """Thank you so much for watching.""")
add("kumar_bye", "refs", K, """Thanks, Lim.""")

body = "SCENES = [\n" + "".join(f"    dict(id={i!r}, rubric={r!r}, speaker={s!r}, text={t!r}),\n" for i, r, s, t in S) + "]\n\n"
P.write_text(head + body + spoken, encoding="utf-8")
tot = 0
for i, r, s, t in S:
    n = len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'\-]*", t)); tot += n
print("TOTAL", tot, "words;", sum(1 for x in S if x[2] == K), "Kumar lines")
