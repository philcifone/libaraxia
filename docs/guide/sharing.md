# Friends and households

Libaraxia is for a few people who know each other: a household and its friends. There are no public profiles and no per-item privacy settings. Instead, what someone can see depends on how they're connected to you.

## Accounts

The first account on a server is its admin. After that, people can register while `ALLOW_REGISTRATION` is on, or an admin can create accounts for them. Usernames are unique whatever their capitals, so `Phil` and `phil` can't both exist.

Each user has their own library, statuses, reviews, wishlist, collections and tags.

## Friends

Find someone on the **Friends** page and send a request. Once they accept, you're friends, and each of you can see the other's:

- profile and stats;
- library (books, movies and music);
- wishlist;
- reviews;
- activity in the **Activity Feed**: what they've added, finished, reviewed and wished for.

Friends can like each other's activity, and notifications say when someone sends you a request, accepts yours, likes your activity, invites you to a household or lends you something.

## Households

A household shares one library: everything any member owns is on the household's shelves, and the heading's switch on **Shelves** shows them together. It's meant for people who share a bookcase.

- **Starting one:** turn a friend's library card over on their profile and choose **Invite to household**. When they accept, you're a household of two, with you as its owner.
- **Joining:** you accept an invite from the household's owner, who must be your friend.
- **Leaving:** anyone can leave, at any time, from the back of a member's library card (**Leave household**; the owner sees **Remove from library** instead). If the owner leaves, the longest-standing member takes over.
- **Set up by an admin:** an admin can skip the invite (a child's account, say), from **Edit** on the person's row in **Settings → Admin → Users** or under **Households** there. The link is the same as an invite's: they join a household whose owner is their friend, or start one with a friend. So a new account joins once it has made friends.

Each member keeps their own statuses, ratings, reviews and collections. Sharing the shelf doesn't share your reading history. Members who aren't also friends see each other's books, but not each other's profiles or feeds.

## Who sees what

You, your household and your friends make up your **circle**.

| What | Who sees it |
|---|---|
| Your library | you, your household, your friends |
| Your household's shared library | its members |
| Your profile, stats, wishlist, reviews, activity | you and your friends |
| An item's page | anyone whose circle includes someone who owns the item or has data on it; a borrower while it's lent to them; admins |
| Your collections, tags, history, exports and settings | you only |
| Your Audiobookshelf connection and progress | you only |
| Your reviews in someone else's Reviews section | your friends only, not household members who aren't also friends |
| Everything | admins |

Every page needs a login, so nothing is public, and apart from admins nobody outside your circle sees anything of yours.

## Lending

Lending records who has a physical copy:

- The item's owner, anyone in their household, or an admin can lend it, mark it returned or delete the record.
- The borrower can be a user in the lender's circle, who is notified and can see the item while they have it, or anyone else, by name.
- The owner is notified when someone else in the household lends or takes back their item.
- The household sees the Lent badge on the shelf, the **Show: Lent out** filter and the loan history. A borrower sees only their own loan.

## Admins

An admin manages users and households (**Settings → Admin**: each name opens that person's profile, **New user** and **Edit** open the account's settings), runs site backups, and cleans up: orphaned images, placeholder covers, unowned books from before items had owners, and duplicate records to merge. An admin can see every library on the server, so give the role only to someone who runs the server anyway.
