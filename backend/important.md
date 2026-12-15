 ---------------------------------deletion----------------------------------------------------------

as you know our policy about deletion is if you wanna delete  account go transfer your site or delete it(they dont know but we soft delete the site (that is the standard as far as i know)) so the user ends up soft deleting acoount .
 if the user later comes back to register again with same email we let and this is brand new user with new id and new everything thats why we should never restore that old dead user their owning are secretly alive in our system and this could create complexity if we were going to filter every thing for that emailed user. so thats why we might have ghost user records and i am sacrifising that memory usage for smooth soft deletion experience.
- this is member removal
Removing a user from a site never deletes the user's account or historical conversation data. It only deactivates their membership in that site. Before removal, any conversations currently assigned to that member must be unassigned or reassigned. Account deletion requires the user to have no active site ownership; all active memberships must first be resolved. Historical messages, conversation participants, and conversation events are preserved.

-------------------------------------auth--------------------------------------------------------------

ambigios things about register i should deecide later.
1. do i get site name and domain from owner when register?
2. should i have number and otp at the register if so it should be added to complete invite as well
3. should i log in user in register or imediately redirect to login after register 

there is a register owner route that used to make a site for every user but i chnaged it to site creation being optional . it has no use but i wanna make sure everything is good and working and if i decide that really no one is going to register to our system without a site i can put it back. i need to make sure operator and admin flows are smooth.

LOGIN
 ↓
access JWT (15 min)
refresh token (30 days)
 ↓
normal API requests
 ↓
access JWT expires
 ↓
POST /auth/refresh
 ↓
old refresh token revoked
new access JWT + new refresh token
 ↓
continue

LOGOUT
 ↓
revoke refresh session
 ↓
clear tokens in dashboard

----------------------------------invitation---------------------------------------------------------

the owner wanna send invitation enters email,name,role for that user calling add member route and clicks send we search for the user and send two diffrent emails for existing or non existing users. leading the nonexisting to complete invite by signup form. and led the existing user to login and then accept the invitation.(question: what if they never see the email or accept what happens to the invitation?)

----------------------------------user-crud-----------------------------------------------------------

there is GET users/:me route for every user to view their account detail and there is no users/:id route since admin can already view details of users on list and they already know the users of their site so they dont need more information about the site the users are working for. 

we also have PATCH users/:me users can only edit their own info. actualy goftino allows admin edit name and avatar for the users that only belong for their site but i dont see any meaning for that now. 
even if this route existed this will belong to sitemembers as well as change role route.
 

DELETE users/:me
Site admins/owners can remove a user from their site, but they cannot delete or deactivate the user's platform account. Account deletion is always an account-level operation performed by the user (subject to the account deletion rules).

DELETE ACCOUNT
       ↓
Are you owner?
       ↓
 YES → reject, transfer ownership first
       ↓
 NO
       ↓
Do you have active assigned conversations?
       ↓
 YES → reject + tell them how many
       ↓
 NO
       ↓
Remove memberships
       ↓
Soft-delete account

---------------------------------site-members------------------------------------------------------------
GET user/list this route is for admin only 
----------------------------------------------site----------------------------------------------
s/:id 

Site deletion:
✅ Owner only
✅ Delete all conversations regardless of status

i had a very hard time deciding should i soft delete ConversationParticipant and ConversationEvent ? eventhough both were backed uped design decision and in our system really didnt matter whether to delete or not. i decided to keep them.
since i decided to keep them thinking they are history based on that decision im keeping the conversation join reequests as well . like the conversation it self is deleted but their participation history , their event history and join request history will remain. i wish i knew why :)i wanna know thoese backing up reasons. maybe becuase of these tables connections to members.yes this could be the only reason.they all have member id on them.

-----------------------------------visitor--------------------------------------------------------

when a visitor returns if their last conversation is resolved or open they see history if it is closed they see a new conversation.

--?? im not sure if it is implemented yet.
-------------------------------------visitors--------------------------------------------------------------
First visit: 1 visitor + 1 session.
Return: still 1 visitor + 2 sessions, with a different token.
Reconnect: still 2 sessions, same token/session ID.
Known visitor + invalid old token: 1 visitor + 3 sessions, with a new token.


--------------------------------conversations---------------------------------------------------- 	   Can be deleted?	Reason
OPEN	No	Work is still active
RESOLVED	Yes	The issue is considered solved
CLOSED	Yes	The conversation is finalized. 
1
RESOLVED means history is still available and the conversation can continue. CLOSED means it is no longer eligible for the widget's current conversation

GET-ALL: if we ever needed to add a route that shows all conversations for an operator regardless of their sites . we should activate colorbased conversations. so the operator can easily distinguish .

CRUD
delete:
Single conversation deletion:
✅ Owner/admin only
✅ Only resolved/closed conversations
❌ Operators cannot delete
all conversation deletion:
✅ Owner only
✅ Delete all conversations regardless of status
Because the whole workspace lifecycle is ending

assignining on first message

conversation transfering
admin can assign conversations to new assignees either one at a time or all conversations of a site. we could have the feature of selecting multiple conversations to transfer but i think it is not needed.

and self committed transfering also follows same pattern. an asssignee can transfer a single conversation or all conversations in a site.

to make use the multiple selected conversations im thinking of a third way . to let admin choose to transfer between all conversations in a site regardless of their assignees. 

---------------------------------conversation-participants-----------------------------------

<!-- CREATE UNIQUE INDEX "uq_active_assignee_per_conversation"
ON "conversation_participants" ("conversation_id")
WHERE "role" = 'assignee' AND "ended_at" IS NULL; -->

apply assignment 
                                                                                                      
//the new assignee hasnt read visitor messages!the person wants
//to take over without seeing messages :)
//but the reason we have this policy is becuse the new operator could
//  be assigned by admin . so they need to know they havnt read the messages
// but again we dont have any policy yet for using read column.
//TO CHECK: come back when read has a meaning for assignee.


there is only one active asignee for each conversation and the readAt colomn belongs to asignee. only participant and asignee can reply to visitor.and no one recieves a unread message count . maybe asignee can be informed that there has been activity after you left. maybe count of all messages after their last read?

Operator

Active/Away status.
Assigned conversations remain assigned.
Cannot simply ignore responsibility without the conversation becoming visible as waiting/overdue.

Admin

Can see conversations needing attention.
Can reassign them.
Can add/remove participants.
Can leave internal notes.
Can resolve/close as an administrative override.

System

visitorWaiting tells you whether the visitor is waiting.
Later, an SLA/timeout mechanism can determine whether something is overdue.
Eventually, automation can reassign overdue work if you actually need it.
---------------------------------------messsages----------------------------------------------------

message crud

create:

all operators can view every conversation, but only the current assignee or explicitly added participants can reply. A conversation starts unassigned, and the first operator who replies automatically becomes the assignee. Operators who are not involved cannot directly reply; they can request to join/help or take over, while the assignee or admin can approve that request. However, requests are not required for admin intervention: an admin can directly assign, reassign, add, or remove participants whenever needed.

update,delete;

both visitors and operators can only delete and edit their messages but only if it is not yet answered. and when edited we flag that message as edited and push the message to message log history and for deletion we show "this message is deleted" in history . for operators we also add an event for this actions.
user:
visitor:
the reasons are same history.
how about we let edit or delete text only if conversation is open and only if the reciever is not answered yet or not seen it yet

---------------------------------------later----------------------------------------------------------------


What I’d improve next:

- Split large “everything in one file” modules such as `site-config.module.ts`, `tags.module.ts`, and `visitor-auth.module.ts` into controller/service/DTO/module files.
- Reduce cross-feature service dependencies. For example, `Users → Sites → Conversations` creates coupling that will get harder to maintain. Prefer events or a narrow domain service for cross-module actions.
- Add a real email provider adapter; the current email service is development logging.
- Add a test suite around auth, invite acceptance, password reset, authorization, and logout—the highest-risk flows.
- Add cleanup for expired password-reset and revoked-token records, such as a scheduled job.
- Make migrations the only source of schema changes and verify they run cleanly from an empty database.
- Consider refresh tokens/session records later if you need multi-device logout, token rotation, or long-lived sessions.

So: strong foundation for an MVP or small SaaS, but I’d treat it as a modular monolith that needs cleanup and tests before significant scale or production security requirements.


