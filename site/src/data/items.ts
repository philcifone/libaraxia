// The showcase's sample items: a few of Phil's books, movies and albums,
// standing in for the real catalog. Each one has its own page with the
// item heading, the catalog card, the library card and the item in 3D.
// The list's order is the shelf's order (mixed on purpose).
//
// Photos: put the real ones in public/items/<slug>/, named for the face
// (.jpg, .jpeg, .png, .webp or .avif), cropped to the edges like the app's
// 3D photos:
//   a book    front, back, spine
//   a VHS     front, back, spine (the left side; `side` for the right, else
//             the spine does for both)
//   an LP     front, back (spine optional: a gatefold's)
//   a CD      front (the whole case front, hinge and all), back, spine
// Each photo found replaces that face's drawn placeholder
// (src/pages/covers/), and the proportions come from the photos: aspect
// from the front, depth from the spine. Until then the placeholders use
// `aspect` and `depth` below.
//
// The facts are each one's first release; change them to your copies.

// The name on the library card's checkout lines (the app prints the
// username), and the sample collections every item page lists
export const reader = 'phil';
export const collections = ['Favorites', 'Doorstoppers', 'Book club'];

export type Media = 'book' | 'video' | 'record';

export interface Session {
    out?: string;            // checked out (started), YYYY-MM-DD
    in?: string;             // checked in (finished)
}

export interface Item {
    slug: string;            // the URL and the photo folder
    media: Media;
    format?: 'VHS' | 'LP' | 'CD';   // none for a book
    title: string;
    subtitle?: string;
    creator: string;         // author, director or artist
    publisher: string;       // publisher, studio or label
    year: number;
    pages?: number;          // a book
    minutes?: number;        // a movie's runtime
    discs?: number;          // an album's, when more than one
    genre: string;           // as the app has them (Google Books, TMDb, Discogs)
    about: string;
    status: string;          // one of STATUSES[media] (src/lib/items.ts), or 'untracked'
    sessions: Session[];
    rating?: number;         // 1-5
    review?: string;
    collections?: string[];  // the ones it's in, from `collections` above
    accession: number;       // the catalog card's Acc. no.
    // The drawn placeholder (until there are photos)
    colour: string;          // the cover
    ink: string;             // its lettering
    aspect: number;          // width / height
    depth: number;           // thickness / height
}

const ABOUT = 'A sample item. Its description goes here.';

// A book's proportions are its own; the cases' are their format's
const VHS = { media: 'video', format: 'VHS', aspect: 0.55, depth: 0.13 } as const;     // 105 x 190 x 25 mm
const LP = { media: 'record', format: 'LP', aspect: 1, depth: 0.012 } as const;        // a 12in sleeve
const CD = { media: 'record', format: 'CD', aspect: 1.136, depth: 0.083 } as const;    // a jewel case, 142 x 125 x 10.4 mm

export const items: Item[] = [
    {
        slug: 'infinite-jest', media: 'book',
        title: 'Infinite Jest', creator: 'David Foster Wallace', publisher: 'Little, Brown', year: 1996, pages: 1079,
        genre: 'Fiction',
        about: 'A sample book. Its description goes here: a few sentences about the book, as the app shows under About this Book.',
        status: 'read', sessions: [{ out: '2024-01-07', in: '2024-04-22' }],
        rating: 5, review: 'A sample review. Text goes here.', collections: ['Favorites', 'Doorstoppers'],
        accession: 458, colour: '#3c4f9c', ink: '#eae33f', aspect: 0.6545, depth: 0.2151,
    },
    {
        slug: 'hackers', ...VHS,
        title: 'Hackers', creator: 'Iain Softley', publisher: 'MGM/UA Home Video', year: 1995, minutes: 105,
        genre: 'Thriller', about: ABOUT,
        status: 'watched', sessions: [{ in: '2025-08-15' }], rating: 4,
        accession: 702, colour: '#101418', ink: '#5cf2a0',
    },
    {
        slug: 'the-hunger-games', media: 'book',
        title: 'The Hunger Games', creator: 'Suzanne Collins', publisher: 'Scholastic Press', year: 2008, pages: 374,
        genre: 'Young Adult Fiction', about: ABOUT,
        status: 'read', sessions: [{ out: '2023-03-04', in: '2023-03-11' }], rating: 4,
        accession: 650, colour: '#1c1c1c', ink: '#e0a030', aspect: 0.66, depth: 0.12,
    },
    {
        slug: 'thick-as-a-brick', ...LP,
        title: 'Thick as a Brick', creator: 'Jethro Tull', publisher: 'Chrysalis', year: 1972,
        genre: 'Rock', about: ABOUT,
        status: 'listened', sessions: [{ in: '2025-02-01' }], rating: 5, collections: ['Favorites'],
        accession: 731, colour: '#d9cdb4', ink: '#2a2420',
    },
    {
        slug: 'the-stand', media: 'book',
        title: 'The Stand', creator: 'Stephen King', publisher: 'Doubleday', year: 1978, pages: 823,
        genre: 'Fiction', about: ABOUT,
        status: 'read', sessions: [{ out: '2022-10-01', in: '2022-11-30' }, { out: '2025-10-03', in: '2025-12-12' }],
        rating: 4, review: 'A sample review. Text goes here.', collections: ['Doorstoppers'],
        accession: 96, colour: '#6e1f1f', ink: '#f3e6cf', aspect: 0.6, depth: 0.27,
    },
    {
        slug: 'hoist', ...CD,
        title: 'Hoist', creator: 'Phish', publisher: 'Elektra', year: 1994,
        genre: 'Rock', about: ABOUT,
        status: 'want to listen', sessions: [],
        accession: 744, colour: '#a8c4d8', ink: '#22303a',
    },
    {
        slug: 'the-fountainhead', media: 'book',
        title: 'The Fountainhead', creator: 'Ayn Rand', publisher: 'Bobbs-Merrill', year: 1943, pages: 754,
        genre: 'Fiction', about: ABOUT,
        status: 'read', sessions: [{ out: '2023-06-02', in: '2023-07-15' }], rating: 3,
        accession: 150, colour: '#26313d', ink: '#efe4cf', aspect: 0.61, depth: 0.2,
    },
    {
        slug: 'the-perks-of-being-a-wallflower', media: 'book',
        title: 'The Perks of Being a Wallflower', creator: 'Stephen Chbosky', publisher: 'Pocket Books', year: 1999, pages: 213,
        genre: 'Young Adult Fiction', about: ABOUT,
        status: 'want to read', sessions: [],
        accession: 655, colour: '#e8e2d4', ink: '#3a3530', aspect: 0.65, depth: 0.08,
    },
    {
        slug: 'dr-strangelove', ...VHS,
        title: 'Dr. Strangelove', subtitle: 'or: How I Learned to Stop Worrying and Love the Bomb',
        creator: 'Stanley Kubrick', publisher: 'Columbia Pictures', year: 1964, minutes: 95,
        genre: 'Comedy', about: ABOUT,
        status: 'watched', sessions: [{ in: '2024-11-09' }], rating: 5, collections: ['Favorites'],
        accession: 705, colour: '#efe9dc', ink: '#1a1a1a',
    },
    {
        slug: 'space', media: 'book',
        title: 'Space', creator: 'James A. Michener', publisher: 'Random House', year: 1982, pages: 622,
        genre: 'Fiction', about: ABOUT,
        status: 'want to read', sessions: [], collections: ['Doorstoppers'],
        accession: 307, colour: '#141b33', ink: '#f2f2f2', aspect: 0.61, depth: 0.23,
    },
    {
        slug: 'the-overstory', media: 'book',
        title: 'The Overstory', creator: 'Richard Powers', publisher: 'W. W. Norton', year: 2018, pages: 502,
        genre: 'Fiction', about: ABOUT,
        status: 'untracked', sessions: [], collections: ['Book club'],
        accession: 611, colour: '#304b2d', ink: '#efe7d2', aspect: 0.65, depth: 0.14,
    },
    {
        slug: 'exit-stage-left', ...LP, depth: 0.02,     // two records in a gatefold
        title: 'Exit...Stage Left', creator: 'Rush', publisher: 'Mercury', year: 1981, discs: 2,
        genre: 'Rock', about: ABOUT,
        status: 'listened', sessions: [{ in: '2026-01-17' }], rating: 4,
        accession: 733, colour: '#2b2b33', ink: '#e6dcc8',
    },
    {
        slug: 'harry-potter-and-the-sorcerers-stone', media: 'book',
        title: "Harry Potter and the Sorcerer's Stone", creator: 'J. K. Rowling', publisher: 'Arthur A. Levine Books', year: 1998, pages: 309,
        genre: 'Juvenile Fiction', about: ABOUT,
        status: 'read', sessions: [{ out: '2021-12-20', in: '2021-12-28' }], rating: 5, collections: ['Favorites'],
        accession: 640, colour: '#7a1f2b', ink: '#f0d27a', aspect: 0.67, depth: 0.12,
    },
    {
        slug: 'the-royal-tenenbaums', ...VHS,
        title: 'The Royal Tenenbaums', creator: 'Wes Anderson', publisher: 'Touchstone Home Video', year: 2001, minutes: 110,
        genre: 'Comedy', about: ABOUT,
        status: 'want to watch', sessions: [],
        accession: 709, colour: '#c8473a', ink: '#f5ecd8',
    },
    {
        slug: 'the-grapes-of-wrath', media: 'book',
        title: 'The Grapes of Wrath', creator: 'John Steinbeck', publisher: 'Viking', year: 1939, pages: 619,
        genre: 'Fiction', about: ABOUT,
        status: 'currently reading', sessions: [{ out: '2026-11-20' }],
        accession: 212, colour: '#9a6430', ink: '#f6ead2', aspect: 0.65, depth: 0.14,
    },
];
