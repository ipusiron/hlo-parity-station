English · [日本語](README.md)

# HLO Parity Station - Find errors on a station sign

![GitHub Repo stars](https://img.shields.io/github/stars/ipusiron/hlo-parity-station?style=social)
![GitHub forks](https://img.shields.io/github/forks/ipusiron/hlo-parity-station?style=social)
![GitHub last commit](https://img.shields.io/github/last-commit/ipusiron/hlo-parity-station)
![GitHub license](https://img.shields.io/github/license/ipusiron/hlo-parity-station)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-blue?logo=github)](https://ipusiron.github.io/hlo-parity-station/?lang=en)

**Day138 - 200 Security Tools with Generative AI**

A station attendant sends “Platform 2.” The sign shows “Platform 5” and passes every check.
Both numbers look plausible to a passenger.

That’s why this experiment uses a fictional platform sign.
Each time a bit changes in transit, you can see one round dot flip.
HLO stands for Hacking Lab Online. The model number HLO-138 at the bottom of the sign marks Day 138 of the series.

## 🌐 Demo

**[Try the station sign](https://ipusiron.github.io/hlo-parity-station/?lang=en)**

You can also open index.html directly from your local copy.
Use **EN** or **日本語** at the top right to switch languages.
The menu below the title lists steps 01 through 06. On a small screen, tap the current activity to open the list.

In step 04, choose **05 Two stations** either after pressing C4 to see “5” pass the checks or after restoring the original “2”.
Recover the missing dot and select **06 Quiz**.
To revisit the sign, choose **Back to Step 05** in the quiz, then **Back to Step 04** in the transmission experiment.
You can resume an experiment or a quiz in the same tab until you reload the page.

## 📸 Screenshots

![Experiment 1 starts with arrows beside row 3 and below column B.](assets/station-en.png)

The 15 large dots show the image. The eight small discs store the sender’s parity bits.
An ivory disc shows 1 and a dark green disc shows 0. The numbers stay fixed after you send the image.
An arrow lights up next to a row or column when its current parity differs from the stored bit.
Columns run from A to C from left to right. Rows run from 1 to 5 from top to bottom.
Experiment 1 hides the sent image until you finish the repair.

## 📖 How to Use

### Experiment 1. Fix one dot without knowing the original digit

In **Repair a dot**, exactly one dot flipped in transit.
Press the navy dot B3 where row 3 meets column B.
It turns yellow, both arrows disappear and the **Sent** and **On display** signs both show a 2.

To use the keyboard, press Tab to reach the dots and use the arrow keys to move between them.
Press Enter or Space to flip the selected dot.
**Undo** reverses your last move. **Restart** restores the starting position for experiment 1.

### Experiment 2. Use parity to detect an error

Yellow means 1 and navy means 0. **Parity** tells you whether the number of ones is even or odd.
Count only the large yellow dots. Record 0 for an even count (including zero) and 1 for an odd count.

| Direction | What to count | Where to read the stored bit |
|---|---|---|
| **Horizontal parity** | Across three dots in a row | On the right, one bit for each of five rows |
| **Vertical parity** | Down five dots in a column | At the bottom, one bit for each of three columns |

The sender transmits 15 image bits and eight parity bits, 23 bits in all. We assume the parity bits arrive intact.

In **Parity check**, select **Horizontal parity** and read row 3.
The outlined dots show 101. Two yellow dots give 0, but the small disc on the right shows 1.
Switch to **Vertical parity** and read column B from top to bottom.
The dots show 10001. Two yellow dots give 0 again. The disc below the column shows 1.

Flip B3 where the two lines meet.
Row 3 now reads 111 and column B reads 10101. Both have three yellow dots.
The two stored bits stay at 1. Both arrows go out because each calculation now gives 1.

The receiver calculates the eight bits from the sign and compares them with the sender’s record.
Finding a mismatch is **error detection**.
If the check bits are intact and you know exactly one dot flipped, you can restore the image by flipping the dot where the arrows meet, as in experiment 1.
That’s **error correction**.

## 💡 Use XOR to compare switch readings

Suppose a log records three switches as 001 before an operation and 100 afterward.
**XOR (exclusive OR)**, written ⊕, gives 0 when two bits match and 1 when they differ.

| Switch | Left | Middle | Right |
|---|---|---|---|
| Before | 0 | 0 | 1 |
| After | 1 | 0 | 0 |
| XOR result | 1 | 0 | 1 |

Compare the bits at each position and you get 001 ⊕ 100 = 101.
The ones in 101 mark the two switches that changed, on the left and right.
To reproduce the table in experiment 2, select **Horizontal parity** and **Row 2**, press A2 and C2 once each and open **How XOR (⊕) works**.

XOR also computes parity. This time, combine the bits within one row from left to right.
For 001 you get 0 ⊕ 0 ⊕ 1 = 1. For 100 you get 1 ⊕ 0 ⊕ 0 = 1.
The yellow dot moved, but each row still has one yellow dot. The parity check for that row misses the change.

## 🚉 Turn platform 2 into platform 5

### Experiment 3. Flip four dots and pass every check

Select **Turn 2 into 5**. The sign starts at 2, just as it was sent. All eight parity bits match and no arrows are lit.
Press the outlined dots A2, C2, A4 and C4 once each, in that order.
Watch the arrows after the third flip. They disappear on the fourth. Compare the two results.

| On screen | Result | What the app compares |
|---|---|---|
| Parity check | ✓ Passed | The parity of five rows and three columns |
| Original image | 4 differences | All 15 dots on the current sign and the original image kept for feedback |

You flipped the four corners of a rectangle. Row 2, row 4, column A and column C each changed in two places.
Both 2 and 5 have row checks 11111 from top to bottom and column checks 010 from left to right.
**Passing the check does not guarantee that the data arrived unchanged.**

### Experiment 4. When a repair adds an error

In **Repair trap**, A2, C2 and A4 have already flipped.
The arrows point to row 4 and column C, but C4 still has its original color.
Press C4 and the arrows disappear, even though the number of errors rises from three to four.

![After pressing C4 in experiment 4, the sign shows a 5 and passes the check.](assets/trap-en.png)

Experiments 1 and 4 both started with one arrow in each direction.
Counting the arrows cannot tell you whether one dot flipped or three did.

## 🎨 Can your own sign pass with four dots changed?

Open **Draw & test**, draw a picture and select **Send this sign**.
Flip A1, B1 and C1. You should see one arrow on the right and three below the sign.
Each flip toggles the arrows for one row and one column.
One more flip cannot clear all three column arrows.

Undo C1 and flip A5 instead. Which dot would you choose next to clear every arrow?
**Restore sent sign** brings back your drawing for another attempt.

## 🎛️ Compare the front and back in 3D

Each large dot flips over like a disc in Othello.
One face is navy and the other is yellow.
In **Draw & test**, the small parity discs also turn as you draw. **Send this sign** locks their values.

In **Repair a dot**, open **3D view** before flipping any dots.
Watch the center dot (B3) as you switch between **Front** and **Back**.
It looks navy from the front and yellow from the back.
From the back, the columns run C, B, A from left to right.
The checks use the front face, so B3 still counts as 0 when you look at it from behind.

![The station sign at an angle in 3D view.](assets/model-en.png)

Switch back to **Angle**, select **One dot** and press **Flip B3**.
The dot makes half a turn around its horizontal axle, bringing the yellow face to the front.
The front bit changes from 0 to 1, and the arrows for row 3 and column B disappear.

Drag the model or focus it and use the arrow keys to rotate it.
Tap another dot on the full sign to select it.
The experiment updates too. You can undo the move in either view.

## 🚦 05. Two stations

### Recover the missing dot at B3

Open [Two stations](https://ipusiron.github.io/hlo-parity-station/relay.html?lang=en) and send a 2.
In experiment 1, B3 arrived as a navy zero.
This time a question mark tells you exactly where the missing value belongs.
Assume the other 14 dots and all eight check bits arrived intact.

A shutter hides the original image after the train leaves.
The receiver shows a question mark at B3. We know its position but its color is missing.
Row 3 and column B cannot be checked yet, so neither arrow lights up.

![B3 is missing. A white ring highlights the horizontal parity bit to the right of row 3.](assets/relay-en.png)

Follow row 3 across to the small disc with a white ring on the receiving sign.
The check bit for row 3 is 1, which tells you there were an odd number of yellow dots.
Both neighbors are yellow. A yellow B3 brings the total to three.
XOR the check bit with the two known values and you get 1 ⊕ 1 ⊕ 1 = 1.

If you pick the wrong color, compare the result of your calculation with the sender’s check bit.
After restoring B3, check that column B also has three yellow dots and matches the bit below it.

### Read rows and columns in six examples

Select **Send next example**. This time B2 goes missing.
The sign still shows a 2, and the row parity is still 1. Should you choose yellow again?

Use the **Example** menu to jump to any of the six examples.

| Examples | Digit sent | Missing dot | Parity bit to read |
|---|---|---|---|
| 1 and 2 | 2 | B3, then B2 | 1 (odd) for rows 3 and 2 |
| 3 and 4 | 4, then 0 | A1, then B4 | 0 (even) for rows 1 and 4 |
| 5 and 6 | 1, then 9 | A3, then C2 | 0 (even) for column A, then 1 (odd) for column C |

In examples 5 and 6, count the yellow dots among the four that arrived in the highlighted column.
Once you restore the missing dot, check its row parity too.

### Step 05 extension. Which patterns of four missing dots have a unique solution?

After recovering one dot, select [What if four dots go missing?](https://ipusiron.github.io/hlo-parity-station/recovery.html?lang=en).
You can also open this experiment from **Try recovering a sign with missing dots** in **How it works**.
Horizontal parity checks each row and vertical parity checks each column.
Find a row or column with one gap and fill it to match its check bit.
Any picture can be a candidate, including shapes other than digits.

| Missing dots | What the receiver can infer |
|---|---|
| A2, C2, A4, C4 | The four corners of a rectangle are missing. Both 2 and 5 fit. |
| A2, C2, A4, B4 | Move the gap from C4 to B4. The receiver can fill B4, A4, A2 and C2 in that order. |
| A2, C2 | Row 2 alone leaves two unknowns. Columns A and C each have one gap, so both values can be recovered. |
| A1, B1, B3, C3, A5, C5 | These six positions form a loop without a complete rectangle. Flipping the entire loop preserves every check. |
| A3, B3, A5, B5 | The corners of a different rectangle are missing. Again, two images fit. |

For each example in the table with two possible images, one extra bit at a position where the images differ resolves the ambiguity.
Request that bit again and look for the next row or column with a single gap.

## 🎫 06. Quiz

[Take the 10-question quiz](https://ipusiron.github.io/hlo-parity-station/quiz.html?lang=en) for feedback after each answer.
On your first attempt, questions 3 and 4 revisit the two cases from step 05. One dot is missing in the first case and all four corners of a rectangle are missing in the second.

In question 1, count the yellow dots in row 2 to find its horizontal parity.
In question 3, read the vertical parity below column B and use the four known dots to recover B3.
In question 4, decide whether both 2 and 5 could match the record with four dots missing.
A dash hides a check bit until you answer. A question mark means a data bit never arrived.

For flipped dots, arrows mark rows and columns whose parity differs from the record.
In question 5, predict which arrows will light up. After you answer, compare the yellow counts before and after the flips and see which checks disagree with the original record.
In question 6, only row 4 and column B have orange arrows.
What should you check before pressing B4?

In question 9, follow the arrows to locate the single flipped dot.
In questions 4 and 10, you can open the two possible digit shapes and compare them with the received dots.
Review missed questions with different examples while keeping your first score.

## 🚆 How can the stations send “TRACK 02”?

In step 05, the sender transmitted the colors of 15 dots to show the shape of a 2.
How could the same two stations send the text “TRACK 02”?
Follow the “TRACK 02” link in step 04, on the quiz results screen or at the top of **How it works** to open the [text example](https://ipusiron.github.io/hlo-parity-station/?lang=en#text-parity).

Both stations use the same table of characters and numbers.
In ASCII, the last character, “2”, has the decimal value 50.
Its seven-bit code is 0110010. We add a leading zero so that each character takes eight bits.

Select **Sent** and find the “T” in row 1, the space in row 6 and the “2” (00110010) in row 8.
Eight rows of eight bits give 64 data bits. Eight row checks and eight column checks bring the total to 80 bits.

Select a data bit to count the ones in its row and column. Leave out the check bits on the right and bottom edges.
With a keyboard, use Tab to enter the table and the arrow keys to move.

Switch to **Received**. The receiver sees “TRACK 03”.
Count the underlined bits in the last two characters below the table.
One bit flip turns “TRACK 02” into “TRACK 03”. Three bit flips turn “TRACK 31” into the same message.
Both possible originals have identical check bits.
If you know just one bit flipped, you can restore “TRACK 02”. If the number of flips is unknown, “TRACK 31” is still possible.

## 🎯 Use cases

**Ways of using this tool in particular**

- Spot a shift swap. In **Draw & test**, use the rows for five days and the columns for three people. Mark each day’s assignee in yellow. With A on day 1 and B on day 5, flip A1, B1, A5 and B5. Two people swap shifts without changing the daily headcount or either person’s total.
- Read a switch log for an electronics project. Compare 001 and 100 in row 2 of experiment 2. The XOR result 101 shows that the outer switches changed state. The two readings cannot tell you how often anyone pressed the switches in between.
- Design a pixel puzzle. Hide A2, C2, A4 and C4 on a 2, leaving the other dots and eight check bits as clues. Once the solver spots that a 5 also fits, hide B4 in place of C4 to give the puzzle a unique solution.

**In class or on your own**

Choose two of the five rows and two of the three columns to form a rectangle.
There are ten ways to choose the rows and three ways to choose the columns, giving 30 rectangles.
Divide the rectangles among classmates and use **Draw & test** to check whether flipping all four corners passes every time.

## 🔗 Try XOR with paper tape

In [Day137 HLO Cipher Mill](https://ipusiron.github.io/hlo-cipher-mill/?lang=en), XOR combines the holes in a paper tape with the pins on a key drum.
Applying XOR again with the same key recovers the original text.

## 🔒 How the app handles your drawings and answers

Transmission, parity checks and scoring all take place in your browser.
The app keeps drawings and answers out of network requests and local storage.
If your browser allows local storage, the app saves your language and sound preferences on this device.

## 🧪 Tests

With Node.js 22 or later, run this command from the project root.
No additional packages are required.

```sh
npm test
```

For a sent digit 2, the tests cover all 32,768 possible patterns of flipped dots and all 32,768 patterns of missing dots.
They also check that exactly 30 patterns of four flips pass every parity check.
The GitHub Actions workflow is set up to run the same tests on pushes and pull requests.

## 📁 Directory layout

```text
hlo-parity-station/
├── .github/workflows/test.yml    # GitHub Actions test workflow
├── .gitattributes                # Line endings and binary files
├── .gitignore                    # Local file exclusions
├── .nojekyll                     # Static hosting on GitHub Pages
├── index.html                    # Station sign and experiments
├── navigation.js                 # Activity navigation and browser history
├── style.css                     # Layout, colors and dot animation
├── station.js                    # Activities, translations and sound
├── core.js                       # Digit shapes, flips and parity checks
├── enamel.js                     # Sign frame and nameplate
├── model.js                      # 3D sign rendering
├── viewer.js                     # Rotation, dot selection and close-up
├── text-parity.js                # ASCII examples and check bits
├── relay.html                    # Direct link to two-station experiment
├── relay.css                     # Sender and receiver layout
├── relay.js                      # Transmission and single-bit recovery
├── erasures.js                   # Recovery steps and possible images
├── recovery.html                 # Direct link to missing-dot experiments
├── recovery.css                  # Candidate images and gap markers
├── recovery.js                   # Gap patterns and retransmissions
├── quiz.html                     # Direct link to ten-question quiz
├── quiz.css                      # Questions and answer layout
├── quiz.js                       # Quiz logic, scoring and review
├── favicon.svg                   # Station sign icon
├── assets/                       # Japanese and English screenshots and art
│   ├── railway.svg               # Railway illustration
│   └── share.png                 # Social preview
├── tests/                        # Automated Node.js tests
├── package.json                  # Test command and Node.js requirement
├── CLAUDE.md                     # Development notes
├── README.md                     # Japanese guide
├── README.en.md                  # English guide
└── LICENSE                       # MIT license
```

## 💻 Requirements

Use a browser with JavaScript and Canvas enabled.
Sound is off by default. You can run the experiments without sound if Web Audio is unavailable.

To use a local server, run this command from the project root and open `http://127.0.0.1:8000/?lang=en` in a browser.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

## 📄 License

[MIT License](LICENSE).

## 🛠️ About this tool

This is Day138 of [200 Security Tools with Generative AI](https://akademeia.info/?page_id=44607).
The project overview is in Japanese.

This lesson assumes all check bits reach the fictional sign intact.
It does not simulate the communications protocol of an actual railway system.

[Record your progress on the Day138 card in Hacking Lab Online](https://hackinglab.online/?lang=en#day138).
