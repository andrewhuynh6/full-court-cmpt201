// CMPT201 LAB — Labs 5 to 7: allocation algorithms, debugging with asserts, MapReduce.
// Each task has a starter, a test program (driver) that prints one ✓ or ✗ line per check, and a solution.

(() => {
  const c = String.raw;
  const HEAD = c`#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
static void ok(int pass, const char *what) { printf("%s %s\n", pass ? "✓" : "✗", what); fflush(stdout); }
`;

  // ── Lab 5 ───────────────────────────────────────────────────────
  const fitStarter = (fn, comment) => c`#include <stdint.h>
#include <stdio.h>

struct header {
  uint64_t size;
  struct header *next;
  int id;
};

// ${comment}
int ${fn}(struct header *list, uint64_t size) {
  // TODO
  return -1;
}
`;

  // wanted: the right id for each case in turn
  const fitDriver = (fn, wanted) => HEAD + c`struct header { uint64_t size; struct header *next; int id; };
int FN(struct header *, uint64_t);
static void test(const int *sizes, int n, int want, int expect) {
  static struct header b[8];
  char list[100] = "";
  for (int i = 0; i < n; i++) {
    b[i].size = sizes[i]; b[i].id = i + 1; b[i].next = i + 1 < n ? &b[i + 1] : NULL;
    sprintf(list + strlen(list), i ? ", %d" : "%d", sizes[i]);
  }
  int got = FN(n ? b : NULL, want);
  char line[220];
  snprintf(line, sizeof line, "sizes [%s], asking for %d: expected id %d, got %d", list, want, expect, got);
  ok(got == expect, line);
}
int main(void) {
  int a[] = {6, 12, 24, 8, 4}, b[] = {32, 16, 8, 64, 16}, d[] = {5, 9, 7}, e[] = {3, 4}, f[] = {10, 50, 20, 50};
  test(a, 5, 7, W0);
  test(b, 5, 16, W1);
  test(d, 3, 9, W2);
  test(e, 2, 10, W3);
  test(a, 0, 1, W4);
  test(f, 4, 1, W5);
}
`.replace(/\bFN\b/g, fn).replace(/\bW(\d)\b/g, (_, i) => wanted[i]);

  const fitHead = c`struct header {
  uint64_t size;
  struct header *next;
  int id;
};
`;

  const fit = (name, fn, comment, ask, hint, wanted, body) => ({
    name, ask, hint, checks: 6, yes: `${name} picks the right block in every case.`,
    files: [{ name: `${name.toLowerCase().replace(' ', '-')}.c`, starter: fitStarter(fn, comment) }],
    driver: fitDriver(fn, wanted),
    solution: [c`#include <stdint.h>
#include <stdio.h>

` + fitHead + '\n' + body],
  });

  Labs.add({
    n: 5, title: 'Memory allocation algorithms', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab5-mem-allocator/',
    ideas: `<ul>
      <li>An allocator keeps a <strong>free list</strong>: a linked list of the blocks nobody is using.</li>
      <li><strong>First fit</strong>: take the first block that is big enough. Quick.</li>
      <li><strong>Best fit</strong>: take the smallest block that is big enough. Least waste now, but it leaves tiny scraps.</li>
      <li><strong>Worst fit</strong>: take the biggest block. What is left over is still big enough to use.</li>
      <li><strong>Coalescing</strong>: free blocks that touch get merged, so a large request can still fit.</li>
    </ul>
    <div class="code-block">free list: 6 → 12 → 24 → 8 → 4      request: 7
first fit: 12    best fit: 8    worst fit: 24</div>`,
    tasks: [
      fit('First fit', 'find_first_fit', 'Return the id of the FIRST block with room for size, or -1 if none has.',
        '<p>Return the <strong>id</strong> of the first block whose size is at least <code>size</code>. Return <code>-1</code> if no block is big enough.</p>',
        'Walk the list with a pointer. Return as soon as one is big enough.',
        [2, 1, 2, -1, -1, 1],
        c`int find_first_fit(struct header *list, uint64_t size) {
  for (struct header *p = list; p != NULL; p = p->next)
    if (p->size >= size)
      return p->id;
  return -1;
}
`),
      fit('Best fit', 'find_best_fit', 'Return the id of the SMALLEST block with room for size, or -1 if none has.',
        '<p>Return the id of the <strong>smallest</strong> block that is still big enough, or <code>-1</code>. If two tie, keep the one found first.</p>',
        'You must see the whole list. Remember the best block so far, and replace it only when you find a smaller one that still fits.',
        [4, 2, 2, -1, -1, 1],
        c`int find_best_fit(struct header *list, uint64_t size) {
  struct header *best = NULL;
  for (struct header *p = list; p != NULL; p = p->next)
    if (p->size >= size && (best == NULL || p->size < best->size))
      best = p;
  return best ? best->id : -1;
}
`),
      fit('Worst fit', 'find_worst_fit', 'Return the id of the BIGGEST block with room for size, or -1 if none has.',
        '<p>Return the id of the <strong>biggest</strong> block that is big enough, or <code>-1</code>. If two tie, keep the one found first.</p>',
        'Same shape as best fit, with the comparison turned around.',
        [3, 4, 2, -1, -1, 2],
        c`int find_worst_fit(struct header *list, uint64_t size) {
  struct header *worst = NULL;
  for (struct header *p = list; p != NULL; p = p->next)
    if (p->size >= size && (worst == NULL || p->size > worst->size))
      worst = p;
  return worst ? worst->id : -1;
}
`),
      {
        name: 'Coalesce (bonus)',
        ask: `<p>The free list is sorted by start address. Two blocks touch when <code>start + size</code> of one equals <code>start</code> of the next. Merge every pair that touches.</p>
          <p>Unlink the absorbed node. Don't <code>free()</code> it: these test blocks did not come from <code>malloc</code>.</p>`,
        hint: 'After merging, do not move on yet: the grown block may touch the next one too.',
        checks: 6, yes: 'Neighbouring blocks merge, gaps stay.',
        files: [{ name: 'coalesce.c', starter: c`#include <stdint.h>
#include <stdio.h>

struct block {
  uint64_t start, size;
  struct block *next;
};

// Merge every pair of free blocks that touch.
void coalesce(struct block *head) {
  // TODO
}
` }],
        driver: HEAD + c`struct block { uint64_t start, size; struct block *next; };
void coalesce(struct block *);
static void show(char *out, struct block *p) {
  out[0] = 0;
  for (int i = 0; p && i < 8; p = p->next, i++)
    sprintf(out + strlen(out), "[%llu,%llu]", (unsigned long long)p->start, (unsigned long long)p->size);
}
static void test(const char *what, int s[][2], int n, const char *expect) {
  static struct block b[8];
  for (int i = 0; i < n; i++) { b[i].start = s[i][0]; b[i].size = s[i][1]; b[i].next = i + 1 < n ? &b[i + 1] : NULL; }
  coalesce(n ? b : NULL);
  char got[300], line[700];
  show(got, n ? b : NULL);
  snprintf(line, sizeof line, "%s: expected %s, got %s", what, *expect ? expect : "nothing", *got ? got : "nothing");
  ok(strcmp(got, expect) == 0, line);
}
int main(void) {
  int two[][2] = {{0,10},{10,20}};
  int gap[][2] = {{0,10},{16,8}};
  int four[][2] = {{0,8},{8,8},{16,8},{24,8}};
  int mix[][2] = {{0,4},{4,4},{20,4},{24,4},{40,4}};
  int one[][2] = {{8,8}};
  test("two neighbours", two, 2, "[0,30]");
  test("a gap", gap, 2, "[0,10][16,8]");
  test("four in a row", four, 4, "[0,32]");
  test("several groups", mix, 5, "[0,8][20,8][40,4]");
  test("one block", one, 1, "[8,8]");
  test("empty list", one, 0, "");
}
`,
        solution: [c`#include <stdint.h>
#include <stdio.h>

struct block {
  uint64_t start, size;
  struct block *next;
};

void coalesce(struct block *head) {
  while (head != NULL && head->next != NULL) {
    if (head->start + head->size == head->next->start) {
      head->size += head->next->size;
      head->next = head->next->next;
    } else {
      head = head->next;
    }
  }
}
`],
      },
    ],
  });

  // ── Lab 6 ───────────────────────────────────────────────────────
  Labs.add({
    n: 6, title: 'Debugging and asserts', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab6-pair-debugging/',
    ideas: `<ul>
      <li>A debugger stops your program so you can look inside it. <code>cgdb</code> can't run in a browser, so practise it in your container.</li>
      <li>Build with debug information first: <code>cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug</code></li>
      <li>An <strong>assert</strong> states what must be true, and stops the program the moment it is not.</li>
      <li>A <strong>side property</strong>: work out a value a second way and compare. If they differ, something broke.</li>
      <li><code>__FILE__</code> and <code>__LINE__</code> become the file name and line number where they are written.</li>
    </ul>
    <div class="code-block">cgdb ./prog    open the program in the debugger
b main         stop at main        (b file.c:20 stops at a line)
r              run
n              next line, stepping over calls
s              step into the call
p x            print x             (p *node prints what it points to)
bt             backtrace: which calls led here
watch x        stop when x changes
c              carry on
q              quit</div>`,
    tasks: [
      {
        name: 'Fix the bugs',
        ask: '<p>Both functions are wrong, and one of them can crash. Fix them.</p>',
        hint: 'Try each function on paper with an empty list, one node, and only negative numbers.',
        checks: 6, yes: 'Both functions handle every list, including the awkward ones.',
        files: [{ name: 'list.c', starter: c`#include <stdio.h>

struct node {
  int value;
  struct node *next;
};

// How many nodes are in the list?
int length(struct node *head) {
  int n = 0;
  while (head->next != NULL) {
    n++;
    head = head->next;
  }
  return n;
}

// The biggest value in a list that has at least one node.
int largest(struct node *head) {
  int best = 0;
  while (head) {
    if (head->value > best)
      best = head->value;
    head = head->next;
  }
  return best;
}
` }],
        driver: HEAD + c`struct node { int value; struct node *next; };
int length(struct node *);
int largest(struct node *);
static void is(const char *what, int got, int expect) {
  char line[120];
  snprintf(line, sizeof line, "%s: expected %d, got %d", what, expect, got);
  ok(got == expect, line);
}
int main(void) {
  struct node c3 = {4, NULL}, b = {9, &c3}, a = {3, &b};
  struct node z = {-7, NULL}, y = {-2, &z}, x = {-5, &y};
  struct node one = {1, NULL};
  is("length of 3 nodes", length(&a), 3);
  is("length of 1 node", length(&one), 1);
  is("largest of 3, 9, 4", largest(&a), 9);
  is("largest of -5, -2, -7", largest(&x), -2);
  is("largest of one node", largest(&one), 1);
  is("length of an empty list", length(NULL), 0);
}
`,
        solution: [c`#include <stdio.h>

struct node {
  int value;
  struct node *next;
};

int length(struct node *head) {
  int n = 0;
  while (head != NULL) {   // count the node you are on, not the next one
    n++;
    head = head->next;
  }
  return n;
}

int largest(struct node *head) {
  int best = head->value;  // start from a real value, not 0
  while (head) {
    if (head->value > best)
      best = head->value;
    head = head->next;
  }
  return best;
}
`],
      },
      {
        name: 'Write ASSERT',
        ask: `<p>Finish the <code>ASSERT(expr)</code> macro. When <code>expr</code> is true it does nothing. When it is false it prints the <strong>file and line</strong> to <code>stderr</code> and calls <code>abort()</code>.</p>`,
        hint: 'Put parentheses around <code>expr</code> wherever you use it, or <code>!a || b</code> will not mean what you think. Wrap the body in <code>do { … } while (0)</code> and end each line but the last with <code>\\</code>.',
        checks: 5, yes: 'Your ASSERT stays quiet when it should, and says where it failed.',
        files: [{ name: 'assert.c', starter: c`#include <stdio.h>
#include <stdlib.h>

// TODO
#define ASSERT(expr)

void check_positive(int x) { ASSERT(x > 0); }
void check_either(int a, int b) { ASSERT(a || b); }
` }],
        driver: HEAD + c`#include <sys/wait.h>
void check_positive(int);
void check_either(int, int);
static void positive(int a, int b) { (void)b; check_positive(a); }
static int stopped(void (*f)(int, int), int a, int b, char *err, size_t cap) {
  int p[2], status = 0;
  if (pipe(p)) return 0;
  fflush(stdout);
  pid_t child = fork();
  if (child == 0) { dup2(p[1], 2); close(p[0]); close(p[1]); f(a, b); _exit(0); }
  close(p[1]);
  size_t n = 0; ssize_t r;
  while (n + 1 < cap && (r = read(p[0], err + n, cap - 1 - n)) > 0) n += r;
  err[n] = 0;
  close(p[0]);
  waitpid(child, &status, 0);
  return !(WIFEXITED(status) && WEXITSTATUS(status) == 0);
}
int main(void) {
  char err[400];
  ok(!stopped(positive, 5, 0, err, sizeof err) && !*err, "a true condition passes without a word");
  int died = stopped(positive, -1, 0, err, sizeof err);
  ok(died, "a false condition stops the program");
  char *at = strstr(err, "assert.c");
  ok(at && strpbrk(at + 8, "0123456789"), "the message on stderr names assert.c and a line number");
  if (*err) printf("  your message: %s%s", err, err[strlen(err) - 1] == '\n' ? "" : "\n");
  ok(!stopped(check_either, 0, 1, err, sizeof err), "ASSERT(a || b) passes when only b is true");
  ok(stopped(check_either, 0, 0, err, sizeof err), "ASSERT(a || b) stops when both are false");
}
`,
        solution: [c`#include <stdio.h>
#include <stdlib.h>

#define ASSERT(expr)                                                      \
  do {                                                                    \
    if (!(expr)) {                                                        \
      fprintf(stderr, "failed: %s at %s:%d\n", #expr, __FILE__, __LINE__); \
      abort();                                                            \
    }                                                                     \
  } while (0)

void check_positive(int x) { ASSERT(x > 0); }
void check_either(int a, int b) { ASSERT(a || b); }
`],
      },
      {
        name: 'Catch the bug',
        ask: `<p><code>bag.sum</code> should always equal the total of the items in the bag, but one function breaks that.</p>
          <ul><li>Write <code>sum_of()</code>: add up the items that are really in the bag.</li><li>Find the bug and fix it.</li></ul>`,
        hint: 'Only the first <code>count</code> items are in the bag. Then compare what each function changes: the items, the count, and the sum.',
        checks: 6, yes: 'The running total now matches the real one.',
        files: [{ name: 'bag.c', starter: c`#include <stdio.h>

#define MAX 16

struct bag {
  int items[MAX];
  int count;
  int sum;   // should always be the total of the items in the bag
};

void add_item(struct bag *b, int value) {
  b->items[b->count++] = value;
  b->sum += value;
}

// Remove item i by moving the last item into its place.
void remove_item(struct bag *b, int i) {
  b->items[i] = b->items[b->count - 1];
  b->count--;
}

// TODO: add up the items that are in the bag now.
int sum_of(const struct bag *b) {
  return 0;
}
` }],
        driver: HEAD + c`#define MAX 16
struct bag { int items[MAX]; int count; int sum; };
void add_item(struct bag *, int);
void remove_item(struct bag *, int);
int sum_of(const struct bag *);
static void is(const char *what, int got, int expect) {
  char line[140];
  snprintf(line, sizeof line, "%s: expected %d, got %d", what, expect, got);
  ok(got == expect, line);
}
int main(void) {
  struct bag b = {{0}, 0, 0};
  is("sum_of an empty bag", sum_of(&b), 0);
  add_item(&b, 5); add_item(&b, 10); add_item(&b, 20);
  is("sum_of 5, 10, 20", sum_of(&b), 35);
  remove_item(&b, 0);
  is("bag.sum after removing the 5", b.sum, 30);
  is("sum_of after removing the 5", sum_of(&b), 30);
  remove_item(&b, 1);
  is("bag.sum after removing the 10", b.sum, 20);
  remove_item(&b, 0);
  is("bag.sum once the bag is empty", b.sum, 0);
}
`,
        solution: [c`#include <stdio.h>

#define MAX 16

struct bag {
  int items[MAX];
  int count;
  int sum;
};

void add_item(struct bag *b, int value) {
  b->items[b->count++] = value;
  b->sum += value;
}

void remove_item(struct bag *b, int i) {
  b->sum -= b->items[i];   // the missing line: before items[i] is overwritten
  b->items[i] = b->items[b->count - 1];
  b->count--;
}

int sum_of(const struct bag *b) {
  int total = 0;
  for (int i = 0; i < b->count; i++)
    total += b->items[i];
  return total;
}
`],
      },
    ],
    quiz: [
      { q: 'In cgdb, what is the difference between <code>n</code> and <code>s</code> on a line that calls a function?', opts: ['n runs the call and stops on the next line; s goes into the function', 's runs the call; n goes into it', 'n restarts the program; s stops it', 'There is none'], ans: 0, exp: 'next steps over, step goes in.' },
      { q: 'Your program crashes deep inside a function. Which command shows the chain of calls that got there?', opts: ['p', 'b', 'bt', 'c'], ans: 2, exp: 'bt is the backtrace.' },
      { q: 'Where does <code>__LINE__</code> point when it is written inside an ASSERT macro?', opts: ['The line where the macro is defined', 'The line where ASSERT was used', 'Line 1', 'The last line of the file'], ans: 1, exp: 'A macro is pasted in where you use it, so __LINE__ is that line.' },
    ],
  });

  // ── Lab 7 ───────────────────────────────────────────────────────
  const TYPES = c`#define MAX 100

typedef struct { int line_number; int value; } Input;
typedef struct { int line_number; int doubled_value; } IntermediateInput;
typedef struct {
  int doubled_value;
  int line_numbers[MAX];
  int line_count;
} Output;
`;
  const mr = (file, ask, body) => ({ name: file, starter: c`#include <stdio.h>

` + TYPES + '\n// ' + ask + '\n' + body });
  const solved = body => [c`#include <stdio.h>

` + TYPES + '\n' + body];

  Labs.add({
    n: 7, title: 'MapReduce', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab7-mapreduce/',
    ideas: `<ul>
      <li>MapReduce splits a big data job into steps that many machines can run at once.</li>
      <li><strong>map</strong> turns each input into a pair. Here: keep the line number, double the value.</li>
      <li><strong>group</strong> collects the pairs that share a value.</li>
      <li><strong>reduce</strong> turns each group into one result. Here: print it.</li>
    </ul>
    <div class="code-block">you type      5        5        2       5        3       2
map (x2)   (1,10)   (2,10)   (3,4)   (4,10)   (5,6)   (6,4)
group      10:[1,2,4]   4:[3,6]   6:[5]
reduce     (10, [1, 2, 4])   (4, [3, 6])   (6, [5])</div>`,
    tasks: [
      {
        name: 'map',
        ask: '<p>Fill in <code>intermediate</code>: the same line number, and the value times two.</p>',
        hint: 'Both arguments are pointers, so use <code>-&gt;</code>.',
        checks: 4, yes: 'Every value is doubled and keeps its line number.',
        files: [mr('map.c', 'Fill in intermediate from input.', c`void map(Input *input, IntermediateInput *intermediate) {
  // TODO
}
`)],
        driver: HEAD + TYPES + c`void map(Input *, IntermediateInput *);
static void test(int line, int value) {
  Input in = {line, value};
  IntermediateInput out = {-99, -99};
  map(&in, &out);
  char msg[160];
  snprintf(msg, sizeof msg, "(line %d, value %d) became (line %d, %d), expected (line %d, %d)", line, value, out.line_number, out.doubled_value, line, value * 2);
  ok(out.line_number == line && out.doubled_value == value * 2 && in.value == value, msg);
}
int main(void) { test(1, 5); test(2, 0); test(3, -4); test(100, 2500); }
`,
        solution: solved(c`void map(Input *input, IntermediateInput *intermediate) {
  intermediate->line_number = input->line_number;
  intermediate->doubled_value = input->value * 2;
}
`),
      },
      {
        name: 'groupByKey',
        ask: `<p>This is called once per pair. <code>output</code> holds the groups made so far (it starts zeroed) and <code>*result_count</code> says how many there are.</p>
          <ul><li>If a group already has this <code>doubled_value</code>, add the line number to it.</li><li>If not, start a new group at the end and count it.</li></ul>`,
        hint: 'Loop only up to <code>*result_count</code>, and <code>return</code> once you have added to a group. Remember <code>(*result_count)++</code> needs the parentheses.',
        checks: 6, yes: 'Equal values share a group, in the order they first appeared.',
        files: [mr('group.c', 'Put one pair into its group.', c`void groupByKey(IntermediateInput *input, Output *output, int *result_count) {
  // TODO
}
`)],
        driver: HEAD + TYPES + c`void groupByKey(IntermediateInput *, Output *, int *);
static Output out[MAX];
static int count;
static void put(int line, int doubled) { IntermediateInput in = {line, doubled}; groupByKey(&in, out, &count); }
static void is(const char *what, int at, int value, const char *lines) {
  char got[200] = "", msg[500];
  for (int i = 0; i < out[at].line_count && i < 12; i++) sprintf(got + strlen(got), i ? ",%d" : "%d", out[at].line_numbers[i]);
  snprintf(msg, sizeof msg, "%s: expected %d with lines [%s], got %d with [%s]", what, value, lines, out[at].doubled_value, got);
  ok(out[at].doubled_value == value && strcmp(got, lines) == 0, msg);
}
int main(void) {
  put(1, 10);
  is("after one pair", 0, 10, "1");
  put(2, 10); put(3, 4); put(4, 10); put(5, 6); put(6, 4);
  char msg[80];
  snprintf(msg, sizeof msg, "six pairs make 3 groups, got %d", count);
  ok(count == 3, msg);
  is("first group", 0, 10, "1,2,4");
  is("second group", 1, 4, "3,6");
  is("third group", 2, 6, "5");
  put(7, 0); put(8, 0);
  is("zero is a value too", 3, 0, "7,8");
}
`,
        solution: solved(c`void groupByKey(IntermediateInput *input, Output *output, int *result_count) {
  for (int i = 0; i < *result_count; i++) {
    if (output[i].doubled_value == input->doubled_value) {
      output[i].line_numbers[output[i].line_count++] = input->line_number;
      return;
    }
  }
  Output *group = &output[(*result_count)++];
  group->doubled_value = input->doubled_value;
  group->line_numbers[0] = input->line_number;
  group->line_count = 1;
}
`),
      },
      {
        name: 'reduce',
        ask: `<p>Print one group on its own line, exactly like this:</p><div class="code-block">(10, [1, 2, 4])</div>`,
        hint: 'Print the opening part, then each line number with <code>", "</code> before all but the first, then close with <code>"])\\n"</code>.',
        checks: 4, yes: 'Every group prints in the right format.',
        files: [mr('reduce.c', 'Print one group.', c`void reduce(Output output) {
  // TODO
}
`)],
        driver: HEAD + TYPES + c`#include <sys/wait.h>
void reduce(Output);
static void test(Output o, const char *expect) {
  int p[2];
  char got[400] = "", msg[900];
  if (pipe(p)) return;
  fflush(stdout);
  pid_t child = fork();
  if (child == 0) { dup2(p[1], 1); close(p[0]); close(p[1]); reduce(o); fflush(stdout); _exit(0); }
  close(p[1]);
  size_t n = 0; ssize_t r;
  while (n + 1 < sizeof got && (r = read(p[0], got + n, sizeof got - 1 - n)) > 0) n += r;
  got[n] = 0;
  close(p[0]);
  waitpid(child, NULL, 0);
  int nl = n && got[n - 1] == '\n';
  if (nl) got[n - 1] = 0;
  snprintf(msg, sizeof msg, "expected %s, got %s%s", expect, *got ? got : "nothing", nl || !*got ? "" : " (no newline at the end)");
  ok(nl && strcmp(got, expect) == 0, msg);
}
int main(void) {
  static Output a = {10, {1, 2, 4}, 3}, b = {6, {5}, 1}, d = {200, {4, 17}, 2}, e = {-8, {3, 9, 11, 12}, 4};
  test(a, "(10, [1, 2, 4])");
  test(b, "(6, [5])");
  test(d, "(200, [4, 17])");
  test(e, "(-8, [3, 9, 11, 12])");
}
`,
        solution: solved(c`void reduce(Output output) {
  printf("(%d, [", output.doubled_value);
  for (int i = 0; i < output.line_count; i++)
    printf("%s%d", i ? ", " : "", output.line_numbers[i]);
  printf("])\n");
}
`),
      },
    ],
  });
})();
