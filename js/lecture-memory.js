// "From lecture" exercises for lectures 4 to 6.
(() => {

const ask = (slide, title, q, opts, ans, exp, frames, code) => ({ slide, title, q, opts, ans, exp, frames, code });
const card = (slot, kind, title, state, look) => [slot, kind, title, state, look];

// ── Lecture 4: scheduling ─────────────────────────────────────────
const fcfs = (slide, n, runs, opts, ans, waits, total) => ask(slide, `FCFS total wait ${n} of 2`,
  `P1, P2, P3 and P4 all arrive at time 0 and run for ${runs}. What is the total waiting time with first come, first served?`,
  opts, ans, `Each process waits for everything ahead of it: ${waits} = ${total}.`,
  [[[card('L', 'proc', 'queue', 'P1 P2 P3 P4', 'a'), card('R', 'mem', 'CPU', 'one at a time')], [['L', 'R', 'in order']], 'Nobody is interrupted, so each waits for all the runs before it.', 'non-preemptive'],
   [[card('C', 'mem', 'total wait', total, 'ok')], [], `${waits}. P1 waits 0.`, 'waiting time']]);

LECTURE.scheduling = [
  fcfs(14, 1, '40, 20, 8 and 10', ['40 + 20 + 8 = 68', '40 + 20 + 8 + 10 = 78', '40 + 60 + 68 = 168', '40 + 60 + 68 + 78 = 246'], 2, '0 + 40 + 60 + 68', '168'),
  fcfs(15, 2, '10, 20, 8 and 40', ['10 + 30 + 38 = 78', '10 + 30 + 38 + 78 = 156', '10 + 20 + 8 = 38', '10 + 30 + 38 + 40 = 118'], 0, '0 + 10 + 30 + 38', '78'),
  ask(22, 'A very long quantum', 'With a very long quantum, round robin behaves like:',
    ['First come, first served', 'Shortest job first', 'Shortest remaining time first'], 0,
    'Nobody is ever preempted: each process finishes before its turn runs out, so they just run in arrival order.',
    [[[card('L', 'proc', 'P1', 'runs to the end', 'ok'), card('R', 'proc', 'P2', 'then this', 'dim')], [['L', 'R', 'next']], 'The timer never fires.', 'RR becomes FCFS']]),
  ask(22, 'A very short quantum', 'With a very short quantum, what can go wrong?',
    ['Processes make no progress because they are reset when preempted', 'Processes make no progress because they are killed when preempted', 'Context switch overhead is too high', 'The ready queue is likely to be empty'], 2,
    'A preempted process resumes where it stopped, so nothing is lost. But every switch costs time, and with a tiny quantum the CPU spends much of it switching.',
    [[[card('L', 'kernel', 'switch', 'costs time', 'bad'), card('R', 'proc', 'real work', 'a tiny slice')], [['L', 'R', 'repeat', 'bad']], 'Too small: mostly switching. Too big: it turns into FCFS.', 'overhead']]),
];

// ── Lecture 5: memory management ──────────────────────────────────
const SEGMENTS = ['BSS', 'Heap', 'Program break', 'Stack'];
const layout = (n, where, ans, exp, name) => ask(12, `Memory layout ${n} of 3`, `In a process’s memory, what is ${where}?`, SEGMENTS, ans, exp,
  [[[card('C', 'mem', name, where.length > 22 ? '' : where, 'ok')], [], exp, 'memory layout']]);

const list = (cap, term) => [[card('L', 'mem', 'head: A', 'size 74', 'a'), card('R', 'mem', 'C', 'size 116'), card('BC', 'mem', 'B', 'size 66')], [['L', 'R', 'next'], ['R', 'BC', 'next']], cap, term];
const HEAP = 'free list, head first:\n  A  at 182   size 74    next = 0\n  C  at 0     size 116   next = 116\n  B  at 116   size 66    next = null';
const fit = (kind, ans, exp, block) => ask(29, `${kind} fit: 50 bytes`, `A program asks for 50 bytes. Which free block does <strong>${kind.toLowerCase()} fit</strong> use?`,
  ['A', 'B', 'C', 'None of them'], ans, exp,
  [list('The allocator walks the list from the head.', 'free list'),
   [[card('C', 'mem', `block ${block}`, `${kind.toLowerCase()} fit`, 'ok')], [], exp, `${kind} fit`]], HEAP);

LECTURE.memmgmt = [
  { slide: 7, title: 'Build a linked list', q: 'Finish <code>append()</code>, which adds a node at the end, and <code>traverse()</code>, which prints the list. Free every node when done.',
    hint: '<code>append</code> takes <code>struct Node **head</code> so it can change the head itself when the list is empty.',
    code: `#include <stdio.h>
#include <stdlib.h>

struct Node {
  int data;
  struct Node *next;
};

struct Node *createNode(int data) {
  struct Node *newNode = malloc(sizeof(*newNode));
  if (newNode == NULL) { perror("malloc"); exit(EXIT_FAILURE); }
  newNode->data = data;
  newNode->next = NULL;
  return newNode;
}

void append(struct Node **head, int data) {
  while (*head != NULL)
    head = &(*head)->next;       // the link that is still empty
  *head = createNode(data);
}

void traverse(struct Node *head) {
  for (; head != NULL; head = head->next)
    printf("%d ", head->data);
  printf("\\n");
}

int main(void) {
  struct Node *head = NULL;
  append(&head, 1);
  append(&head, 2);
  append(&head, 3);
  printf("Linked List: ");
  traverse(head);

  struct Node *current = head;
  while (current != NULL) {
    struct Node *temp = current;
    current = current->next;
    free(temp);
  }
}`,
    run: 'clang list.c -o list && ./list', see: '<code>Linked List: 1 2 3</code>. The memory allocator uses this same structure to track free blocks.',
    frames: [
      [[card('L', 'proc', 'head', 'NULL'), card('R', 'mem', 'node 1', 'malloc()', 'a')], [['L', 'R', 'set head']], 'The first append changes head, so it needs head’s address.', 'struct Node **'],
      [[card('L', 'mem', 'node 1', 'next'), card('R', 'mem', 'node 2', 'next = NULL', 'ok')], [['L', 'R', 'next', 'ok']], 'Later ones fill in the last empty next.', 'append at the tail'],
    ] },
  layout(1, 'the segment at the top that grows down', 3, 'The stack holds local variables and stack frames, and grows toward lower addresses.', 'Stack'),
  layout(2, 'the line at the upper edge of the growing region', 2, 'The program break is the boundary above the heap. brk() and sbrk() move it.', 'Program break'),
  layout(3, 'the region that grows up', 1, 'malloc() hands out memory from the heap. Below it sit BSS (uninitialized data), Data and Text.', 'Heap'),
  ask(21, 'In what order were they freed?', 'Freed blocks go to the head of the list. In what order were A, B and C freed, first to last?',
    ['A then B then C', 'A then C then B', 'B then C then A', 'C then B then A'], 2,
    'The list reads A, C, B from the head. The head was added last, so freeing order is the reverse: B, then C, then A.',
    [list('Read the list from the head.', 'insert at head'),
     [[card('L', 'mem', 'B', 'first', 'a'), card('R', 'mem', 'A', 'last', 'ok'), card('BC', 'mem', 'C', 'second')], [['L', 'BC'], ['BC', 'R']], 'Newest is at the head, oldest at the tail.', 'B, C, A']],
    HEAP),
  fit('First', 0, 'First fit takes the first block that is big enough. The head is A.', 'A'),
  fit('Worst', 2, 'Worst fit takes the biggest block: C, with 116.', 'C'),
  fit('Best', 1, 'Best fit takes the smallest block that still fits: B, with 66 (50 plus a 16-byte header).', 'B'),
];

// ── Lecture 6: virtual memory ─────────────────────────────────────
const NEAR = ['0, 3, 9', '6, 12', '5, 7, 11, 13', '4, 8, 10, 14'];
const locality = (kind, ans, exp, cap) => ask(11, `${kind} locality`, `A program has just used memory locations 6 and 12. ${kind} locality suggests it may soon use:`,
  NEAR, ans, exp, [[[card('L', 'proc', 'just used', '6 and 12'), card('R', 'mem', 'soon', NEAR[ans], 'ok')], [['L', 'R', 'likely', 'ok']], cap, `${kind.toLowerCase()} locality`]]);

const split = (bits, page, offset, cap) => [[card('L', 'proc', 'address', bits, 'a'), card('R', 'mem', 'page | offset', `${page} | ${offset}`, 'ok')], [['L', 'R', 'split']], cap, 'page number, offset'];

LECTURE.virtmem = [
  locality('Spatial', 2, 'Spatial locality: addresses <em>near</em> ones just used, so the neighbours of 6 and 12.', 'Arrays and structs are walked in order.'),
  locality('Temporal', 1, 'Temporal locality: the <em>same</em> addresses again soon.', 'Loop variables are used over and over.'),
  ask(29, 'Split the address', 'Pages are 32 bytes and there are 8 pages. What does address <code>10011010b</code> mean?',
    ['Page 10011, offset 010', 'Page 100, offset 11010', 'Page 010, offset 10011', 'Page 11010, offset 100'], 1,
    '32 bytes needs 5 offset bits (2<sup>5</sup>). 8 pages needs 3 page bits (2<sup>3</sup>). The page number is on the left.',
    [split('10011010', '100', '11010', 'First count the offset bits from the page size, on the right.')]),
  ask(34, 'Translate the address', 'Using the page table, what is the physical address for virtual address <code>0010 1011 1101 1100b</code>?',
    ['<000001, 1111011100>', '<001010, 1111011100>', '<111010, 1111011100>', '<000101, 1111011100>'], 3,
    'The table’s entries have 6 bits, so the offset is the last 10: <code>1111011100</code>. The page is <code>001010</code>, which maps to frame <code>000101</code>. The offset never changes.',
    [split('0010101111011100', '001010', '1111011100', 'Six bits of page, ten of offset.'),
     [[card('L', 'kernel', 'page table', '001010', 'a'), card('R', 'mem', 'frame', '000101', 'ok')], [['L', 'R', 'maps to', 'ok']], 'Only the page number is swapped for a frame number.', 'translation']],
    'page number   frame number\n000001        001010\n111010        000011\n101001        000111\n001010        000101'),
  ask(48, 'Count the LRU page faults', 'There are 4 page frames and LRU replacement. How many page faults for <code>1, 2, 3, 4, 5, 2, 4, 5, 1, 5</code>?',
    ['2', '5', '6', '10'], 2,
    'Faults: 1, 2, 3, 4 (filling), then 5 (throws out 1), then 1 again (throws out 3, the least recently used). 2, 4, 5 and the last 5 are hits. That makes 6.',
    [[[card('L', 'mem', 'frames', '1 2 3 4'), card('R', 'mem', '5 arrives', '1 is oldest', 'bad')], [['L', 'R', 'fault', 'bad']], 'The first four each fault, and then 5 pushes out page 1.', 'LRU'],
     [[card('L', 'mem', 'frames', '5 2 3 4'), card('R', 'mem', '1 returns', '3 is oldest', 'bad')], [['L', 'R', 'fault', 'bad']], '2 and 4 were used since, so 3 is the victim. 6 faults in all.', 'least recently used']]),
  ask(51, 'Second chance: the victim', 'The pointer is on page 001. Which page is replaced next?',
    ['Page 110', 'Page 111', 'Page 101', 'Page 001'], 2,
    '001 has ref bit 1: clear it and move on, wrapping to 110. 110 and 111 also have 1: clear and move on. 101 has 0, so it is the victim.',
    [[[card('L', 'mem', 'page 001', 'bit 1 to 0', 'a'), card('R', 'mem', 'page 110', 'bit 1 to 0', 'a')], [['L', 'R', 'wrap']], 'A 1 buys one more round.', 'reference bit'],
     [[card('L', 'mem', 'page 111', 'bit 1 to 0', 'a'), card('R', 'mem', 'page 101', 'bit is 0', 'bad')], [['L', 'R', 'next']], 'The first 0 found loses.', 'victim']],
    'ref bit   page\n   1      110\n   1      111\n   0      101\n   1      001   <- next victim pointer'),
];

['scheduling', 'memmgmt', 'virtmem'].forEach(Lecture.addPictures);
})();
