Admin

View site
Update site settings/configuration
Configure visitor form/widget preferences

Invite users as operators/admins
Remove site members
Change a member's role
View the site's members
Transfer site ownership/responsibilities when necessary

View conversations
Remove conversation
Reply
Assign conversations
Transfer conversations
Resolve/reopen
Change priority
Manage tags
Add internal notes

View visitors belonging to their site
View visitor details
Potentially update visitor profile information
Delete a visitor
Operator
----------------------------------------------------------------------------------------------------------
Operator

View conversations they are allowed to work on
Reply
Claim/accept conversations
Transfer conversations
Resolve/reopen conversations
Change priority
Add internal notes
Add/remove tags

View relevant visitor information
View visitor conversation history
---------------------------------------------------------------------------------------------------------
only owner can delete site and transfer ownership
---------------------------------------------------------------------------------------------------------
| Action                       | Owner | Admin (non-owner) | Operator |
| ---------------------------- | :---: | :---------------: | :------: |
| Change **operator → admin**  |   ✅   |         ✅         |     ❌    |
| Change **admin → operator**  |   ✅   |         ✅         |     ❌    |
| Change **their own role**    |   ❌   |         ❌         |     ❌    |
| Change **owner's role**      |   ❌   |         ❌         |     ❌    |
| Remove an **operator**       |   ✅   |         ✅         |     ❌    |
| Remove a **non-owner admin** |   ✅   |         ✅         |     ❌    |
| Remove **the owner**         |   ❌   |         ❌         |     ❌    |
| Remove **themselves**        |   ❌   |         ❌         |    ❌*    |
| **Transfer ownership**       |   ✅   |         ❌         |     ❌    |
| Delete the site              |   ✅   |         ❌         |     ❌    |

------------------------------------------------------------------------------------------------------


1. Site roles

You have only:

Capability	Operator	Admin
View conversations in their site	✅	✅
Reply to an assigned conversation	✅	✅
Reply to a conversation they're a participant in	✅	✅
Reply to an unassigned conversation → automatically become assignee	✅	✅
View visitors	✅	✅
Manage conversations they're involved in	✅	✅
Resolve/close their conversations	✅	✅
Assign/reassign conversations	❌	✅
Add/remove participants	❌	✅
Manage site members	❌	✅
Change member role	❌	✅
Remove members	❌	✅
Delete conversations	❌	✅
Administrative resolve/close of someone else's conversation	❌	✅
Site-level administrative operations	❌	✅


---------------------------------------------------------------------------------------------
admins permissions in conversations
reassign
add a participant
leave an internal note
resolve/close if appropriate



---------------------------------------------------------------------------------------------

I would define Away roughly as:

Do not give this operator new work, and make their existing waiting work visible to management. 

You don't necessarily need automatic reassignment immediately.

Later you can add:

Away + visitor replies
        ↓
automatically reassign

or:

waiting > X minutes
        ↓
escalate / reassign  
(right now this just grabs admins attention)
-------------------------------------------------------------------------------------------

owner
{
  "email": "Markus_Fay@yahoo.com",
  "password": "123456789Zz"
}

admin 
{
  "email": "bessie92@gmail.com",
  "password": "123456789Ss"
}

{
  "email": "lisa89@hotmail.com",
  "password": "123456789Dd",
}
517320bbc4fe34967b5cf88caa67a49c46066a2f1fe675fe47782ae0bd2c1bfa