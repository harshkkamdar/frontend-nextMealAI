'use client'

import { Fragment, type ReactNode } from 'react'
import { Chapter, LabShell } from '../_parts'

type Item = [title: string, line: ReactNode]

/** One list of changes: a title and one plain sentence each. */
function Changes({ items }: { items: Item[] }) {
  return (
    <ul className="overflow-hidden rounded-[16px] border border-ink-12 bg-card">
      {items.map(([title, line]) => (
        <li key={title} className="border-b border-ink-09 px-5 py-4 last:border-b-0">
          <span className="block text-[16px] font-semibold leading-[1.35]">{title}</span>
          <span className="mt-1 block max-w-[70ch] text-[15px] leading-[1.5] text-ink-65">{line}</span>
        </li>
      ))}
    </ul>
  )
}

const Sub = ({ children }: { children: ReactNode }) => <h3 className="mb-3 mt-10 text-[11.5px] font-semibold uppercase tracking-[1.8px] text-ink-62 first:mt-0">{children}</h3>

const KNOWS: Item[] = [
  ['Geo knows your day before you ask', 'Geo sees today\'s food against your targets, today\'s planned workout and your top sets from the last three sessions, so "what\'s my workout today?" and "how much protein is left?" get an answer straight away.'],
  ['Progression from your real numbers', 'When Geo suggests a lift, it starts from your last top set, adds 2.5 kg or a rep, and tells you which session it is building on.'],
  ['Your last workout, by name', '"What was my last workout?" gets the session and what was in it: "Push on Thursday: bench, overhead press".'],
]

const LOGGING: Item[] = [
  ['Logs first, asks less', 'Geo logs what you tell it and offers Undo and Adjust buttons. If you list a meal without amounts, it logs typical portions and names them so you can correct them.'],
  ['Corrections that stick', '"It was 250 g", "make it 2 servings" and "move the eggs to lunch" change the entry you meant and rescale its calories.'],
  ['2 servings stays 2 servings', 'Servings and serving size are saved with each food, so a food you logged as 2 servings reopens as 2.'],
  ['Finds foods you have logged before', 'Loose names like "bega cheese" or "Nandos" find your earlier entries and reuse their numbers.'],
  ['Branded foods', 'When a product is not in the food database, Geo looks it up on the web itself and reads kcal or kJ correctly.'],
  ['Nutrition label photos', 'Photograph a label and say "add 50 g". Geo reads the per-100 g column, converts kJ to kcal and logs that amount.'],
  ['"Fill my remaining calories with X and Y"', 'Geo works out the grams for each food, shows the totals and logs them when you say so.'],
  ['Copying meals', 'Copying the same meal twice no longer duplicates it, and you can copy only some of a meal\'s items.'],
  ['Photo logs land in the right meal', 'A photo estimate files under the meal and day you picked.'],
  ['Allergies and diet style', 'An allergy saved as "None" no longer blocks foods like Danone, and Geo respects vegetarian, vegan and other diets when it logs or plans.'],
]

const PLANS: Item[] = [
  ['Better programs', 'New programs vary the exercises, set rep ranges by goal and rest by movement, and fit your equipment and injuries. Ask for "more exercises" and Geo picks them itself from the exercise library.'],
  ['See it before it replaces your plan', 'Ask to see a plan first and Geo makes a draft you can change. "Use this plan" switches over.'],
  ['Edits land where you mean', 'Plan edits understand "today", weekdays, rest days, plural names, changes across the whole program and reordering a day. Several days can change in one request.'],
  ['Editing keeps your place', 'Changing your program keeps you on the day you were on.'],
  ['Changes during a workout', 'Swap an exercise mid-session and Geo updates today\'s session and your program together.'],
]

const TRUST: Item[] = [
  ['Says "done" only when it is', 'If a change did not save, Geo says so and offers to try again.'],
  ['Calories always add up', 'Every calorie number Geo gives you is worked out from the protein, carbs and fat, so the totals match.'],
  ['Safe by design', 'Geo does not advise on medication or supplement doses, and does not set targets below 1,200 kcal for women or 1,500 kcal for men.'],
  ['Faster', 'Home loads three to four times faster, and Geo recovers on its own when a request fails. Geo also remembers your preferences between conversations and can read a workout program from a photo.'],
]

const LOOK: Item[] = [
  ['Your FIQR design', 'Every screen is rebuilt in navy, orange and cream, with Archivo, flat white cards and one orange action per screen.'],
  ['Five tabs', 'Home, Food, Geo, Train and Check-in, with Geo in the middle.'],
  ['Home, from your mock-up', 'Geo\'s line with a one-tap "Log it again", calorie and macro bars you can tap for a breakdown, the Log food button, your next workout with Resume, and Weight, Sleep, Steps and Water. A row appears when your check-in is due.'],
  ['Food', 'A week strip, the day\'s targets, your meals and a month view. Tap a food to change its amount or meal, delete it with Undo or copy it to another day.'],
  ['One "+" for everything', 'Photo, search, menu scan, water, weight, sleep, mood, energy and workouts from one menu, with your usual foods one tap away.'],
  ['Manual entry', 'Set any number of servings with a stepper or by typing. Numbers you edited stay when you change the amount, and "Create" appears when search finds nothing.'],
  ['Photo estimates you can adjust', 'Type the grams, edit each item\'s numbers and add a note for Geo before logging.'],
  ['Screens update by themselves', 'After you log something, Food, Home and Check-in refresh on their own.'],
  ['Train', 'Next up, this week, your program, a history calendar and weekly volume. A live workout shows one exercise at a time with last time\'s numbers, a muscle diagram and a rest timer, and ends with a summary against last time.'],
  ['Check-in', 'Its own tab: your week, weight trend, averages and Geo\'s read, then proposed targets you can preview and apply or keep. You choose your check-in day.'],
  ['Talking to Geo', 'The Geo tab lists your conversations, which you can rename or delete. Replies carry buttons such as Undo, Adjust and Use this plan.'],
  ['Plans, onboarding and settings', 'A plan builder and "Ask Geo for a plan", welcome screens with one question per screen, and settings for coaching style, reminders, rest timer, health sync, data download and account deletion.'],
]

const FEEDBACK: [string, 'Fixed' | 'Improved', string][] = [
  ['Workouts feel basic and repetitive', 'Improved', 'Geo now programs by goal, progresses from your last sessions and picks from the exercise library. Ask it for a new program and tell us what you think.'],
  ['Photo estimates cannot be adjusted', 'Fixed', 'You can type the grams and edit each item\'s numbers, and the totals follow.'],
  ['A Geo-like flow, not a standalone estimator', 'Improved', 'A note field and "Ask Geo with this photo" hand the photo to Geo. The standalone estimator is still there for now.'],
  ['The estimator puts food in the wrong meal', 'Fixed', 'The meal and day you choose are saved with the log.'],
  ['Editing the program resets the days', 'Fixed', 'You stay on the day you were on.'],
  ['Manual input is not ideal', 'Improved', 'A servings stepper, edited numbers that stay put, and "Create" when search finds nothing.'],
  ['Editing the diary; a food should open its own page', 'Improved', 'One tap opens the food\'s editor, as a sheet over the diary.'],
  ['2 servings are logged as 1', 'Fixed', 'Servings are saved and reopen correctly.'],
  ['The problems found in real Geo conversations', 'Fixed', 'All 13 are fixed, from Geo saying "done" when nothing saved to plans failing to build and meals copied twice.'],
]

type Fix = [flagged: string, fix: string, proof: string]

/** What George flagged on the new design, newest round first: the fix and how it was checked. Round 7 is our own. */
const ROUNDS: [round: string, fixes: Fix[]][] = [
  ['Round 14', [
    ['Geo wouldn\'t log a food that doesn\'t fit my diet', 'Telling Geo you ate chicken on a vegetarian or vegan profile got a refusal, while the app logged it with a warning. Geo now logs it as well and mentions once that it doesn\'t fit your diet, offering to update your profile if your diet has changed. Allergies still make Geo check with you first, and meal plans still leave out foods that don\'t fit your diet.', 'On the live app with a vegan profile, "Log 200g grilled chicken breast for lunch" logged 352 kcal and replied that it doesn\'t fit your vegan diet.'],
    ['After typing, a page stayed scrolled with its title under the header', 'Pages were sized to Safari\'s tallest view, which is taller than what you see, so once the keyboard closed the page stayed scrolled down. Pages are now sized to the visible screen and go back to the top.', 'In an iPhone simulator, on Weight after typing a note and closing the keyboard: the live app stayed scrolled with "What does the scale say?" hidden, and the new version shows it at the top.'],
  ]],
  ['Round 13: found testing on an iPhone', [
    ['Saving a weight, Save sat behind the keyboard\'s toolbar', 'iPhone Safari floats a toolbar over the bottom of the page while you type, and Save ended up under it. Save now steps out of the way while the keyboard is up and comes back when you close it. The same goes for Sleep, Water, Mood, Energy and Workout logs, the photo result\'s Log button, and the buttons in sign-up and password reset.', 'In an iPhone simulator with the on-screen keyboard, on Weight with a note being typed: Save is out of the way while typing and back in place once the keyboard closes.'],
    ['Editing a diary entry on iPhone left its name and close button off screen', 'The edit sheet now stays above the keyboard and shows in full again when the keyboard closes. The grams box in a food\'s amount sheet is no longer cut off either.', 'In an iPhone simulator: changed a logged item\'s servings and typed grams in a food\'s amount sheet, with the keyboard open and after closing it.'],
    ['"1 servings"', 'One of anything now reads "1 serving", and the same for glasses of water, hours asleep, sets, reps and weeks.', 'On the live app, a food\'s amount sheet reads "1 serving · 85 g". An automated test checks every count in the app.'],
    ['Food names from the database showed in capitals ("CHICKEN")', 'Names and brands that arrive in capitals now read normally, like "Chicken" from Wegmans, in search and in what Geo finds.', 'On the live app, searches for chicken, cheddar cheese and granola bar returned 58 database results, none in capitals.'],
  ]],
  ['Round 12', [
    ['Geo drafted a program I couldn\'t see, then couldn\'t update it', 'Geo only got an id back for its draft, so it couldn\'t show you the plan or read it again, and it rebuilt the draft instead of changing it. Edits also failed when Geo wrote an exercise name in a different order to the plan ("Cable Face Pull" against "Face Pull (Cable)"). Geo now gets every day and exercise of the draft, lists it in the same reply, edits that draft, and shows the result. Exercise names match in any word order everywhere.', 'On the live app, "Draft me a 3 day push, pull, legs program" listed all three days and twelve exercises straight away; "swap the first pull exercise for a dumbbell rear delt fly, then show me" changed the draft on the first try and listed it again.'],
    ['2,190 kJ came out as the wrong calories', 'Geo recalculated calories from protein, carbs and fat instead of using the energy printed on the label. The label\'s energy now always wins, converted from kJ.', 'On the live app, a 276 g pack at 2,190 kJ is 523 kcal.'],
    ['Adding an exercise in the plan builder showed no results on iPhone', 'The keyboard opened while the sheet was still sliding up, and the sheet kept the half-finished size it had at that moment, so it opened blank or stayed half height. Sheets now sit in the space above the keyboard and go back to full size when it closes. The same applies to Geo\'s message box, which the keyboard used to cover. The builder is also one tap from Train with Build a new plan.', 'In an iPhone simulator with the on-screen keyboard: Add exercise opens with the search box and results above the keyboard and returns to full height when it closes, and Geo\'s message box stays above the keyboard.'],
    ['There should be a way to name a scanned item', 'Tap Edit name and numbers on a photo item to name it, and "unknown_item" never shows again. Saved meals and diary foods can be renamed too.', 'Automated tests for each.'],
    ['We hunted for the same kinds of bugs across the app', 'Shrinking a workout can no longer delete a set you finished. Last session\'s weight no longer replaces the weight in your plan. A day that fails to load says so instead of showing 0 kcal. Saved meals and foods are found whatever order you type the words in. Error messages are in plain words, and the app no longer says something saved when it didn\'t.', 'Automated tests for each kind of bug, so new cases are caught too.'],
  ]],
  ['Round 11', [
    ['"Update my carbs to 250g" changed my other macros to numbers I never set', 'Geo sent your new carbs together with your old calorie total. Those didn\'t add up, and a backup rule in our code swapped in a generic split. That rule is gone. Changing one macro now keeps your other macros and adjusts calories to match, and if the numbers don\'t add up, Geo tells you and changes nothing.', 'On the live app, "Update my carbs to 250g per day" on a 2,100 kcal plan with 150 g protein, 240 g carbs and 60 g fat set 250 g carbs at 2,140 kcal and kept 150 g protein and 60 g fat.'],
    ['We looked for anywhere else the app filled in numbers you didn\'t choose', 'Check-in replaced your fat target with a fixed share of calories; it now keeps your fat and moves carbs. Changing one target in Settings could overwrite the others in your nutrition plan; they now stay. Adding an exercise without sets and reps saved 3 × 10 with 90 seconds rest; Geo now asks or suggests numbers and says so. A food logged for another day was filed under a meal guessed from the clock; Geo now asks which meal.', 'Automated tests for each, and on the live app "Log a banana for yesterday" now gets "What meal should I log the banana under?" instead of a guessed meal.'],
    ['Swapping an exercise after a set moved that set to the new exercise', 'The sets you\'ve done stay on the exercise you did, and the new exercise takes the sets still to do.', 'An automated test: 1 of 3 bench press sets done, then a swap to dumbbell press, keeps that set on bench press and gives dumbbell press the other 2.'],
    ['The app said "saved" when it wasn\'t', 'A workout set that fails to save now says so, and a failed add, remove or swap is undone on screen. Changes made offline that couldn\'t be saved are listed instead of disappearing. Health sync, making a new plan active and saving a food say when they fail.', 'Automated tests for each.'],
    ['Editing a food could change its amount or zero its macros', 'Changing only the meal of a diary entry keeps its amount exactly (250 g no longer becomes 249 g). A food you add yourself needs calories, protein, carbs and fat, so a blank field is never saved as 0.', 'Automated tests with both cases.'],
  ]],
  ['Round 10: found in our own audit', [
    ['"2 slices for lunch and 2 slices as a snack" was refused as a duplicate', 'Geo now checks the meal and the amount as well as the food, so a second serving or the same food in another meal is logged, while a true repeat is still caught.', 'On the live app, "Add 2 slices of sourdough for lunch and 2 slices as a snack" logs both, one under each meal.'],
    ['Editing calorie targets in Settings didn\'t reach Home or the diary', 'The new target now updates your nutrition plan, which Home and the diary read.', 'On the live server, saving a target of 1,850 kcal moved the nutrition plan from 1,900 to 1,850.'],
    ['Finishing a workout after changing the plan mid-session didn\'t move you to the next day', 'A plan change during a workout now keeps the workout linked to the updated plan, so Finish moves you on.', 'An automated test with two plan changes during one workout.'],
    ['Workout sets could be lost on a bad connection', 'Sets save in order, Finish waits until your last set has saved and tries again when you tap Finish again, and leaving the workout saves your last change first.', 'Automated tests, including a save that fails just before Finish.'],
    ['"Make it 2 servings" left the grams unchanged', 'Changing servings now updates the grams too, so the diary shows the right amount.', 'An automated test: 1 serving of 50 g becomes 2 servings of 100 g with double the macros.'],
    ['Geo sometimes said "I\'m logging that" without logging', 'Geo now checks any claim that it is logging or changing something against what actually saved, then does it or says nothing changed.', 'An automated test with the exact reply.'],
    ['A maintenance goal got a weight-loss suggestion at check-in', 'Check-in now reads maintenance, general health and performance goals as maintenance.', 'An automated test.'],
    ['A slow moment could sign you out', 'After a quiet sign-in refresh, a busy server now shows its real message instead of "Session expired" and signing you out.', 'An automated test with a refresh followed by a busy server.'],
    ['Security and privacy', 'We audited the app and closed gaps that could have let one account reach another account\'s photos or plans, or sign up with an admin address. We found no sign they were ever used.', 'Automated tests for each, and a check of every stored photo and workout.'],
  ]],
  ['Round 9', [
    ['Geo can\'t read my photos', 'The AI model Geo ran on was retired by our provider around 1 December, and Geo quietly switched to a backup model that can\'t see images, so your photos never reached it. Geo now runs on GPT-6 Luna, and its backup reads images too, so a retired model can\'t take photos away again.', 'On the live app, a nutrition label sent as a screenshot reads 385 kcal and 11 g protein per 100 g.'],
    ['Web search doesn\'t work, and Geo tells me to check the wrapper', 'Web search was tied to the retired model, so every search failed and Geo fell back to guessing. It works again, and Geo reads a page from a link you send.', 'On the live app, Geo found the Hungry Jack\'s Spicy Grilled Chicken at 332 kcal and 22.4 g protein, the same as their website, and read the same numbers from the link you sent.'],
    ['Geo showed code instead of logging, and sometimes couldn\'t generate a response', 'Both came from the backup model: it sometimes wrote its instructions as text, or nothing at all. A reply like that now counts as a failed attempt and Geo tries again, so that code can\'t reach you.', 'An automated test with the exact reply you got.'],
    ['Geo is way too slow', 'Geo now spends less time deliberating before each step. Logging a food that needs a web lookup takes about half as long, and simple questions answer in a few seconds.', 'Timed on three of your messages: two foods with a web lookup went from 55 to 32 seconds, and "How much protein have I got left today?" from 5.4 to 3.5 seconds. On the live app they took 28 and 3 seconds.'],
    ['"Adjust my nutrition program calories to 1900" was refused as a workout plan', 'Changes to calories and macros now always go to your nutrition plan, even when Geo picks the other plan first.', 'On the live app, "Adjust my nutrition program calories to 2100 total. Reduce protein by only 10g and take the rest from carbs" set the nutrition plan to 2,100 kcal with protein 10 g lower, and left the workout plan alone.'],
    ['My friend couldn\'t get Geo to build his program from screenshots', 'Geo couldn\'t add new days to an existing program, so it asked which day he meant, or for a plan ID. Geo can now add whole days, give each day a weekday and add rest days in one go, never asks for an ID, and describes the plan as it really is after a change.', 'On the live app, a 2-day Chest and Arm plan, then "Chest day Monday arm day tuesday" and "Add Leg Day for Wednesday … Saturday and Sunday are rest days", ends with all five training days and both rest days in place.'],
    ['My friend\'s plan builder wouldn\'t save', 'That was the old app: its exercise picker only took exercises from the library, so typed ones like "Band Face Pull" stayed blank and blocked saving. The new app adds any exercise you type.', 'In the new app\'s builder, typing an exercise that isn\'t in the library offers to add it as typed.'],
    ['Swapped exercises need to carry over rest times', 'A swap now keeps the old exercise\'s rest, sets and reps unless you ask for different ones.', 'An automated test: swapping a 90-second Machine Chest Fly for Dumbbell Fly keeps 90 seconds.'],
    ['The diary shows "serving", "4 mls" or the wrong amount', 'Each food shows its weight or volume when it\'s known, like "500 g" or "1,000 ml", with a count where it helps, like "2 pouches · 350 g". "1 serving" only shows when nothing else is known.', 'Automated tests with your entries: mince logged as 500 g shows "500 g", and 4 × 250 ml of Raw C shows "1,000 ml".'],
    ['Show a tick when a food is added', 'Tapping + in Log food turns it into an orange tick on that food straight away, and it stays ticked while the food is on your plate.', 'On the live app, tapping + on a recent food ticks that row.'],
    ['Geo\'s menu advice is inconsistent', 'Asked what to order, Geo now leads with a top pick and its macros, then an alternative, instead of asking what sounds good.', 'On the live app, a cafe menu got a top pick with its estimated macros and an alternative, within the test account\'s vegetarian diet and allergies.'],
  ]],
  ['Round 8', [
    ['The recap said my weights stayed the same, but my reps went up', 'The recap compared only your heaviest set, so extra reps on the other sets didn\'t count. It now compares every set with the same set last time, and Geo\'s line names the lifts that went up and, when your total volume rose, by how much.', 'An automated test with your 24 Nov workout now shows bench +2 reps and the shoulder press +1 rep instead of "Same as last", and Geo\'s line reads "You beat last time: Dumbbell Bench Press +2 reps and iso-lateral shoulder press +1 rep."'],
    ['A tick for finishing the workout', 'The recap opens with an orange tick next to "Session done".', 'On the live app, a finished workout\'s recap shows the tick.'],
    ['Show the weight and reps of every set, like the old app', 'Each exercise on the recap lists its sets, such as "47.5 kg × 8" or "BW × 10". Opening a finished workout from History shows the same.', 'On the live app, a finished workout opened from History lists the weight and reps of each set.'],
    ['The tab bar still floats up the page', 'We reproduced it on an iPhone simulator. With Reduce Motion and its cross-fade option turned on, Safari stays a little short after the keyboard closes until the page reloads, and that lifts the bar. The bar now stays at the bottom of the screen while that lasts.', 'In the iPhone simulator with those settings on, the bar stays at the bottom after the keyboard closes, with Safari\'s toolbar collapsed or expanded.'],
  ]],
  ['Round 7: found in our own testing', [
    ['Opening a past workout moved its start time to now', 'Opening a finished workout from History reset its start time, so some workouts showed on the wrong day or with "NaN kg" volume. Opening a workout no longer changes it, and the server refuses to move a finished one. The 91 workouts of yours this touched are back to their real start times.', 'On the live app, a past workout opens on its real date with its volume (30 kg), and its start time is the same after opening it.'],
    ['Food search showed wrong calories', 'Some foods read kilojoules as calories, and branded foods showed the calories for 100 g as one serving: 28 g of cheddar showed 432 kcal and green kiwifruit showed 0. Search now converts kilojoules, scales to the serving and leaves out products with no nutrition data.', 'On the live app, 28 g of cheddar shows 120 kcal, green kiwifruit 58 kcal per 100 g and 15 g of olive oil 120 kcal.'],
    ['Older days in the food diary showed "Nothing logged"', 'The diary and the month view loaded only your latest 50 logs, so days older than about ten days looked empty. They now load every log in the range.', 'An automated test with six foods a day for 60 days, served 50 at a time like the real server, shows a day five weeks back, and the month view shows all 31 days.'],
    ['Home and Settings showed different calorie targets', 'Home used your nutrition plan\'s targets and Settings used your profile\'s. Every screen now shows the same targets, and changing them in Settings updates your plan.', 'On the live app, Settings shows 2,600 kcal a day, the same as Home.'],
    ['Editing an active plan opened the old copy, and "Make this my plan" failed', 'Saving changes now opens the new version of the plan, and any earlier plan can be made active again.', 'Automated tests that answer the way the real server does.'],
    ['Geo conversations couldn\'t be deleted, and a new name didn\'t stick', 'Both work now.', 'On the live app, a renamed conversation keeps its name after reloading, and a deleted one is gone.'],
    ['Geo didn\'t save foods you dislike, and didn\'t use your name', 'Saving dislikes or favourite cuisines failed, and took any other change in the same message with it. They now save and Geo sees them. Geo also reads your name correctly now.', 'Automated tests against a copy of the real profile table.'],
    ['Unfinished workouts piled up', 'Cancelling a plan with Geo left its workout running, and starting a new workout left the old one open. Cancelling now ends the workout, and Start asks whether to resume the open workout or discard it. Workouts left open this way were closed.', 'With Push left open, tapping Start on Pull asks "Push is still open" with Resume Push or Discard it and start Pull, and discarding starts Pull. No workout from a cancelled plan is still open.'],
    ['Foods logged from search, Geo or a photo didn\'t show until a reload', 'Home and Food now update straight away after "Log now", a multi-food meal through Geo, a photo or a favourite.', 'Automated tests for each way of logging.'],
    ['Foods you log yourself skipped the diet and allergy check', 'Geo checked every food against your diet and allergies, but search, "Log again", favourites and photos didn\'t. They now log the food and warn you, for example "Salmon nigiri doesn\'t fit your vegetarian diet", with Undo.', 'On a vegetarian test account, "Log again" on salmon nigiri logs it and shows "Salmon nigiri doesn\'t fit your vegetarian diet." with Undo.'],
    ['Check-in numbers', 'Check-in now suggests the usual adjustment after two weeks of steady progress, uses only the weigh-ins inside that week, and a weigh-in updates the weight in Settings.', 'Automated tests, including a weigh-in from after the week that is no longer counted.'],
    ['Workout numbers', 'Weights Geo puts on a plan now show, a 60-second plank shows as seconds, "last time" comes from finished workouts and follows a swapped exercise, the next set starts from the weight you just lifted, a set ticked just before Finish is kept, and a rest of 0 is allowed.', 'An automated test for each.'],
    ['Saved meals couldn\'t be found', 'Saving a meal said "It\'s under Meals when you add food", but there was no Meals list there. Saved meals now sit on Log food under Meals, and one tap logs the whole meal.', 'On the test account, a saved Protein Shake shows under Meals on Log food.'],
    ['Food logging details', 'Switching an entry from servings to grams no longer keeps "2 eggs", saving a food under a name you already have saves your new numbers, favourites log onto any past day, and a photo of a packaged food starts at one serving instead of the whole pack.', 'On the live server, a photo of a 60-gummy jar comes back as one serving of 2 gummies, 25 kcal. The rest have automated tests.'],
    ['Messages that hid the real problem', 'A photo that couldn\'t be saved said "Check your connection", and reaching Geo\'s daily limit said "Didn\'t send. Retry". Both now say what happened. Sign-up shows every password rule before you submit.', 'Automated tests with the server\'s real error answers.'],
    ['Our tests passed while these bugs were live', 'Our automated tests used made-up server answers that didn\'t always match the real ones. Tests now use the real answers, and before each update a live check signs in to a test account and checks the main screens\' data on the real server.', 'Its first runs caught a cheddar listed at 0 kcal and a cracker at 533 kcal for 3.8 g. Both are fixed.'],
  ]],
  ['Round 6', [
    ['Photo recognition still isn\'t right: the creatine gummies came back at 0 kcal', 'The photo was recognised as creatine infused gummies, but the Your photo screen read the result in the wrong format, so every item showed 0 kcal. It now shows each item\'s grams and calories, and logging keeps them.', 'On the live app, a chicken and rice photo shows 451 kcal across 5 items with their grams, and a tortellini photo logs at 458 kcal.'],
  ]],
  ['Round 5', [
    ['Geo refused to log "600g raw chicken breast" because the macros didn\'t match the calories', 'When Geo\'s numbers don\'t add up, it now works the food out again from its nutrition per 100 g and logs it, without stopping to ask you. If that fails too, it searches the web.', 'Your exact message, "600g raw chicken breast, 10ml olive oil lunch", now logs straight away: 622 kcal and 139 g protein for the chicken, with no warning.'],
    ['You had to ask Geo to use raw chicken numbers', 'A food you call raw, cooked or dry is checked against that state, and Geo\'s reply quotes the numbers that were saved.', 'The chicken now logs at 23 g protein per 100 g, the raw figure, instead of the cooked figure of 31 g that Geo used before.'],
    ['The olive oil was blocked as a duplicate, then logged twice', 'When Geo retries a meal, an item that already saved counts as logged. It is no longer blocked or added a second time.', 'In the same test the olive oil was logged once.'],
    ['The "Heads up" note repeated the same sentence three times', 'The note lists each problem once.', 'Your message no longer brings up the note at all.'],
  ]],
  ['Round 4', [
    ['Geo misreads kJ, or reads the per-100 g column', 'The kJ conversion was right. Your label photo was sideways and the rows got mixed up, with sugars read as carbs. Labels are now read by a stronger image model, the macros are checked against the energy on the label, and in chat the label\'s numbers replace Geo\'s own guess.', 'Your exact photo with "Salmon nigiri 6 pieces" now logs 320 kcal, 14.8 g protein, 48.1 g carbs and 6.3 g fat, as on the label.'],
    ['Geo said the swap didn\'t go through, but it did', 'Geo has a check that stops it claiming changes it didn\'t make. It didn\'t know about swaps, so it replaced Geo\'s correct reply. It now knows every change Geo can make.', 'In a live workout, Geo swapped the exercise and kept its "I\'ve swapped" reply.'],
    ['The swap search doesn\'t fit the page', 'The swap sheet opens full height, like the Log food search, and the results scroll inside it.', 'Checked at phone size with the screen cut to the height left when the keyboard is open.'],
    ['The menu prompt disappears when a photo is attached', '"Scan this menu…" stays in the box when you attach the photo. A photo sent without text now goes as "Here\'s the photo", so Geo scans the menu instead of answering "What is this?".', 'An automated test picks the menu prompt, attaches a photo and checks the prompt is still there and sent with it.'],
    ['The logo is inconsistent, and the orange part of the Q doesn\'t match the logo file', 'Every Q is now drawn from your logo file: in Geo, the tab bar, Check-in, the wordmark and the browser tab icon.', 'Every Q now comes from one shared drawing, built from the measurements in your logo file.'],
  ]],
  ['Round 3', [
    ['The reset password email opens a page that can\'t be reached', 'The link in the email pointed to a test address. It now opens "Choose a new password" in the app.', 'On the live app, a new reset link opens "Choose a new password".'],
    ['Check-in lost the weight progress chart, and Home needs positive reinforcement', 'The weight chart is back on Check-in and now on Home too: your start weight, every weigh-in, a dashed goal line and how much you\'ve lost, in green when you\'re heading to your goal.', 'Checked on the live app: the weight card shows on Home.'],
    ['Sleep logged days ago carries into the next days', 'The Sleep tile shows only a night logged today, so it resets each day.', 'An automated test checks that a night logged on an earlier day no longer shows today.'],
    ['Reps pre-fill to the bottom of the range when last time was outside it', 'Each set starts from last time\'s reps, even when they were outside the range.', 'An automated test: an 8–12 set with 15 reps last time starts at 15, not 8.'],
    ['The current set has too many numbers', 'Kg, reps and the tick sit side by side on one line.', '28.75 kg fits on that line on the narrowest iPhone.'],
    ['Train\'s "This week" doesn\'t move', 'The workout history didn\'t mark workouts as finished, so the week counted none. It now does.', 'Your 4 sessions that week now count, instead of 0 of 6.'],
    ['The Geo bubble is gone, and there\'s no way to swap an exercise mid-workout', 'Geo has a button in the workout\'s bottom bar, and each exercise has a Swap button that keeps your sets, reps and rest. Tapping Geo anywhere opens it over the screen you\'re on, like before.', 'Checked on the live app: Geo opens over Train.'],
    ['Meals show calories only', 'Each meal header shows protein, carbs and fat next to the calories, like "622 kcal · 25.7 P · 118.9 C · 16 F".', 'An automated test checks every meal header shows all four.'],
    ['Copy should let me pick foods and plan ahead, and it left foods off', '"Copy foods" on any meal: tick the foods you want, then pick any day in the next week and any meal. Foods with a zero macro, like mince with no carbs, were being dropped; they now copy.', 'A snack with 3 identical kiwis copied with all 4 foods.'],
    ['72.75 kg shows as 72.8', 'It was saved as 72.75; only the display rounded. Weights now show two decimals everywhere.', 'An automated test checks the weight chart keeps 72.75.'],
    ['An iced long black was refused for having no macros', 'Zero-calorie drinks only matched a short list. Long black, tea, Coke Zero and the like now log.', '"Add iced long black for breakfast" logged through Geo.'],
  ]],
  ['Round 2', [
    ['Adjust guessed "2 servings"', 'Adjust now asks what to change it to (half a serving, 2 servings or a different amount) and changes nothing until you choose.', 'It is one of the 31 Geo test cases, and all 31 pass.'],
    ['28.75 kg shows as 28.8 in the live workout', 'The live workout keeps two decimals, and the +2.5 kg button keeps them too.', 'An automated test checks 28.75 shows as 28.75 and steps up to 31.25.'],
    ['Previous and Next float over the sets', 'They sit in a solid bar docked to the bottom of the screen.', 'Checked in a live workout at phone size.'],
    ['Settings says "Couldn\'t save that" for push notifications', 'A bug on our side: every Settings change failed once your settings had been saved the first time. Notifications come through the phone app, not the web link.', 'Confirmed on the live app: Settings changes save.'],
    ['iPhone zooms in on the grams field and stays zoomed', 'iPhone zooms into small text boxes when you tap them. The app now tells it not to, and you can still pinch to zoom.', 'The setting is on every page of the live app.'],
  ]],
  ['Round 1', [
    ['Rep-range fields can\'t be typed in, and + or − shows "NaN"', 'Kg and reps can be typed, and a rep range records the one number you hit.', 'An automated test reads ranges like 8–12 and records one number for each set.'],
    ['Label photos in Log food don\'t work properly, and should work like the chat', 'Four faults, all fixed: chat photos had stopped working, two-column labels read the per-100 g column as the serving (a 192 kcal serving showed as 77), some label layouts lost their calories, and non-food items were added at 0 kcal.', 'A photo check sends 5 real photos, 2 labels and 3 plates, through the same recognition Log food and chat use, and passes 23 of 23. The Your photo screen itself was fixed in Round 6.'],
    ['No real way to interact with the Check-in page', 'Opening the review used up your check-in, so it vanished as soon as you looked; now only Apply or Keep records it. "Check in now" works on any day, every day and tile opens a breakdown, and "Ask Geo about my week" talks it through.', 'Checked on the live app with a test account.'],
  ]],
]

/** One round's fixes: what was flagged, then the fix and its proof. */
function Fixes({ fixes }: { fixes: Fix[] }) {
  return (
    <ul className="overflow-hidden rounded-[16px] border border-ink-12 bg-card">
      {fixes.map(([flagged, fix, proof]) => (
        <li key={flagged} className="border-b border-ink-09 px-5 py-4 last:border-b-0">
          <span className="block text-[16px] font-semibold leading-[1.35]">{flagged}</span>
          <span className="mt-1 block max-w-[70ch] text-[15px] leading-[1.5] text-ink-65"><b className="font-semibold text-ink">Fix.</b> {fix}</span>
          <span className="mt-1 block max-w-[70ch] text-[15px] leading-[1.5] text-ink-65"><b className="font-semibold text-ink">Proof.</b> {proof}</span>
        </li>
      ))}
    </ul>
  )
}

const MOVED: [string, string][] = [
  ['Tabs', 'Home, Food, Geo, Train and Check-in. "More" is gone: Settings is behind the person button on Home, and Plans, the activity log and the food database are in Settings.'],
  ['The Geo button', 'The centre button opens your conversations with Geo. "Ask Geo" buttons on each screen open a quick chat.'],
  ['Removed', 'Dark mode and the theme choice, and the Language, Share progress and Analytics settings.'],
  ['Home', 'The weight chart moved to Check-in. Steps come from the phone app, so the Steps tile is empty on the web.'],
  ['Consent', 'Existing users see a one-time consent screen.'],
]

const PHONE: Item[] = [
  ['iPhone and Android', 'FIQR is packaged as an iPhone and Android app, with its own icon and launch screen.'],
  ['Works offline', 'Logs are kept on the phone and sent when you are back online, and a notice shows while you are offline.'],
  ['Apple Health and Health Connect', 'Steps, energy, weight, sleep and workouts come in from the phone, and finished workouts go back to it.'],
  ['Reminders', 'Check-in and logging reminders, set in Settings.'],
  ['FIQR Plus', 'A subscription screen with monthly and yearly plans, ready to connect to the App Store and Google Play.'],
]

export default function UpdatesPage() {
  return (
    <LabShell
      eyebrow="FIQR update"
      title="What's new in FIQR."
      lede={<>Everything that has changed since the version you are using now. Geo&apos;s improvements are already live in your app. The new design is on this link, and you can sign in with your usual account.</>}
    >
      <a href="/login" className="mb-2 inline-flex h-12 items-center gap-2 rounded-[15px] bg-ink px-5 text-[16px] font-semibold text-cream active:opacity-80">Open the new app <span aria-hidden="true">→</span></a>

      <Chapter n="New" id="latest" title="Your feedback on the new design" intro="Newest first: what you flagged or we found, what we changed and how we checked it.">
        {ROUNDS.map(([round, fixes]) => <Fragment key={round}><Sub>{round}</Sub><Fixes fixes={fixes} /></Fragment>)}
      </Chapter>

      <Chapter n="00" id="glance" title="At a glance">
        <ul className="grid max-w-[72ch] list-disc gap-3 pl-5 text-[16px] leading-[1.5]">
          <li>Geo knows your day, logs first, corrects the right entry, builds better programs and only says &quot;done&quot; when something saved.</li>
          <li>Every screen is rebuilt on your FIQR design and your Home and Check-in mock-ups.</li>
          <li>Of your 8 feedback points, 4 are fixed and 4 are improved. All 13 problems we found in real Geo conversations are fixed.</li>
          <li>We test Geo against 26 real situations from your feedback, from logging 2 servings to reading a label in kJ, and it passes all 26.</li>
        </ul>
      </Chapter>

      <Chapter n="01" id="geo" title="Geo, the coach" intro="Already live in the app you use today.">
        <Sub>Knows your day</Sub><Changes items={KNOWS} />
        <Sub>Logging</Sub><Changes items={LOGGING} />
        <Sub>Plans and workouts</Sub><Changes items={PLANS} />
        <Sub>Honest, safe, fast</Sub><Changes items={TRUST} />
      </Chapter>

      <Chapter n="02" id="feedback" title="Your feedback, point by point">
        <ul className="overflow-hidden rounded-[16px] border border-ink-12 bg-card">
          {FEEDBACK.map(([what, status, note]) => (
            <li key={what} className="grid gap-x-6 gap-y-1 border-b border-ink-09 px-5 py-4 last:border-b-0 grid-cols-[minmax(0,1fr)_auto]">
              <span className="text-[16px] font-semibold leading-[1.35]">{what}</span>
              <span className={status === 'Fixed' ? 'h-7 rounded-full bg-ink px-3 text-[13px] font-semibold leading-7 text-cream' : 'h-7 rounded-full border border-ink-16 px-3 text-[13px] font-semibold leading-[26px] text-ink'}>{status}</span>
              <span className="col-span-2 max-w-[70ch] text-[15px] leading-[1.5] text-ink-65">{note}</span>
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter n="03" id="design" title="The new design" intro="On this link, with your own account and data.">
        <Changes items={LOOK} />
      </Chapter>

      <Chapter n="04" id="moved" title="What moved">
        <ul className="overflow-hidden rounded-[16px] border border-ink-12 bg-card">
          {MOVED.map(([what, line]) => (
            <li key={what} className="border-b border-ink-09 px-5 py-4 last:border-b-0">
              <span className="block text-[16px] font-semibold">{what}</span>
              <span className="mt-1 block max-w-[70ch] text-[15px] leading-[1.5] text-ink-65">{line}</span>
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter n="05" id="phone" title="The phone app">
        <Changes items={PHONE} />
      </Chapter>

      <Chapter n="06" id="next" title="What we need from you">
        <ol className="grid max-w-[72ch] list-decimal gap-3 pl-5 text-[16px] leading-[1.5]">
          <li><a href="/login" className="font-semibold underline decoration-ink-35 underline-offset-4">Open the new app</a> and sign in with your own account: log a few meals, ask Geo something, open a workout.</li>
          <li>Ask Geo for a new program and tell us what you think of it.</li>
          <li>Send anything that feels off, with a screenshot if you can.</li>
        </ol>
      </Chapter>
    </LabShell>
  )
}
