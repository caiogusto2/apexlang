-- Caiu no Golpe. Install in a dedicated schema with no existing demo objects.
-- All records in this script are synthetic.

create table bank_accounts (
    "ID" NUMBER(4,0),
    "NAME" VARCHAR2(26),
    "CPF" NUMBER,
    "EMAIL" VARCHAR2(300),
    "TELEFONE" NUMBER,
    "FIRST" VARCHAR2(300),
    "LAST" VARCHAR2(300),
    "TEMP" NUMBER,
    "BALANCE" NUMBER,
    PRIMARY KEY ("ID")
);

create table bank_transfers (
    "SRC_ACCT_ID" NUMBER(6,0),
    "DST_ACCT_ID" NUMBER(5,0),
    "DESCRIPTION" VARCHAR2(26),
    "AMOUNT" NUMBER(8,0),
    "TXN_ID" NUMBER,
    "TXN_DATE" DATE,
    PRIMARY KEY ("TXN_ID")
);

create table ogb_users (
    "ID" NUMBER,
    "FIRST" VARCHAR2(4000),
    "LAST" VARCHAR2(4000),
    "EMAIL" VARCHAR2(4000),
    "DOB" DATE,
    "SIGN_UP_DATE" TIMESTAMP (6),
    "TELEFONE" NUMBER,
    "CPF" NUMBER,
    CONSTRAINT "OGB_USER_PK" PRIMARY KEY ("ID")
);

create table ogb_posts (
    "ID" NUMBER,
    "CONTENT" VARCHAR2(4000),
    "POSTED_DATE" TIMESTAMP (6),
    "FILANAME" VARCHAR2(200),
    "MIME_TYPE" VARCHAR2(100),
    "VISION_CLASS" VARCHAR2(500),
    "IMAGEM" BLOB,
    CONSTRAINT "OGB_POSTS_PK" PRIMARY KEY ("ID")
);

create table ogb_comments (
    "ID" NUMBER,
    "COMMENT_TEXT" VARCHAR2(4000),
    CONSTRAINT "OGB_COMMENTS_PK" PRIMARY KEY ("ID")
);

create table ogb_creates (
    "ID" NUMBER,
    "POSTER_ID" NUMBER,
    "POST_ID" NUMBER,
    CONSTRAINT "OGB_CREATES_PK" PRIMARY KEY ("ID")
);

create table ogb_follows (
    "ID" NUMBER,
    "FOLLOWER_ID" NUMBER,
    "FOLLOWED_ID" NUMBER,
    "FOLLOWED_DATE" TIMESTAMP (6),
    CONSTRAINT "OGB_FOLLOWS_PK" PRIMARY KEY ("ID")
);

create table ogb_views (
    "ID" NUMBER,
    "VIEWER_ID" NUMBER,
    "POST_ID" NUMBER,
    "VIEW_DATE" TIMESTAMP (6),
    CONSTRAINT "OGB_VIEWS_PK" PRIMARY KEY ("ID")
);

create table ogb_likes (
    "ID" NUMBER,
    "LIKER_ID" NUMBER,
    "POST_ID" NUMBER,
    "LIKE_DATE" TIMESTAMP (6),
    CONSTRAINT "OGB_LIKES_PK" PRIMARY KEY ("ID")
);

create table ogb_user_made_comment (
    "ID" NUMBER,
    "USER_ID" NUMBER,
    "COMMENT_ID" NUMBER,
    "COMMENT_DATE" TIMESTAMP (6),
    CONSTRAINT "OGB_MADE_COMMENT_PK" PRIMARY KEY ("ID")
);

create table ogb_commented_on (
    "ID" NUMBER,
    "COMMENT_ID" NUMBER,
    "POST_ID" NUMBER,
    CONSTRAINT "OGB_COMMENTED_ON_PK" PRIMARY KEY ("ID")
);

create table ogb_replies (
    "ID" NUMBER,
    "COMMENT_ID" NUMBER,
    "REPLY_TO" NUMBER,
    "REPLY_DATE" TIMESTAMP (6),
    CONSTRAINT "OGB_REPLIES_PK" PRIMARY KEY ("ID")
);

ALTER TABLE "BANK_TRANSFERS" ADD FOREIGN KEY ("SRC_ACCT_ID")
    REFERENCES "BANK_ACCOUNTS" ("ID") ENABLE;
ALTER TABLE "BANK_TRANSFERS" ADD FOREIGN KEY ("DST_ACCT_ID")
    REFERENCES "BANK_ACCOUNTS" ("ID") ENABLE;
ALTER TABLE "OGB_COMMENTED_ON" ADD CONSTRAINT "OGB_COMMENT_ID_FK" FOREIGN KEY ("COMMENT_ID")
    REFERENCES "OGB_COMMENTS" ("ID") ENABLE;
ALTER TABLE "OGB_COMMENTED_ON" ADD CONSTRAINT "OGB_COMMENTED_ON_POST_FK" FOREIGN KEY ("POST_ID")
    REFERENCES "OGB_POSTS" ("ID") ENABLE;
ALTER TABLE "OGB_CREATES" ADD CONSTRAINT "OGB_CREATOR_FK" FOREIGN KEY ("POSTER_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_CREATES" ADD CONSTRAINT "OGB_CREATED_POST_FK" FOREIGN KEY ("POST_ID")
    REFERENCES "OGB_POSTS" ("ID") ENABLE;
ALTER TABLE "OGB_FOLLOWS" ADD CONSTRAINT "OGB_FOLLOWER_FK" FOREIGN KEY ("FOLLOWER_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_FOLLOWS" ADD CONSTRAINT "OGB_FOLLOWED_POST_FK" FOREIGN KEY ("FOLLOWED_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_LIKES" ADD CONSTRAINT "OGB_LIKING_USER_FK" FOREIGN KEY ("LIKER_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_LIKES" ADD CONSTRAINT "OGB_LIKED_POST_FK" FOREIGN KEY ("POST_ID")
    REFERENCES "OGB_POSTS" ("ID") ENABLE;
ALTER TABLE "OGB_REPLIES" ADD CONSTRAINT "OGB_REPLY_MADE_FK" FOREIGN KEY ("COMMENT_ID")
    REFERENCES "OGB_COMMENTS" ("ID") ENABLE;
ALTER TABLE "OGB_REPLIES" ADD CONSTRAINT "OGB_REPLY_TO_FK" FOREIGN KEY ("REPLY_TO")
    REFERENCES "OGB_COMMENTS" ("ID") ENABLE;
ALTER TABLE "OGB_USER_MADE_COMMENT" ADD CONSTRAINT "OGB_COMMENTER_FK" FOREIGN KEY ("USER_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_USER_MADE_COMMENT" ADD CONSTRAINT "OGB_COMMENTED_POST_FK" FOREIGN KEY ("COMMENT_ID")
    REFERENCES "OGB_COMMENTS" ("ID") ENABLE;
ALTER TABLE "OGB_VIEWS" ADD CONSTRAINT "OGB_VIEWER_FK" FOREIGN KEY ("VIEWER_ID")
    REFERENCES "OGB_USERS" ("ID") ENABLE;
ALTER TABLE "OGB_VIEWS" ADD CONSTRAINT "OGB_VIEWED_POST_FK" FOREIGN KEY ("POST_ID")
    REFERENCES "OGB_POSTS" ("ID") ENABLE;

CREATE PROPERTY GRAPH bank_graph
  VERTEX TABLES (
    "BANK_ACCOUNTS"
      KEY ( "CPF" )
      PROPERTIES ( "NAME", "CPF", "BALANCE", "EMAIL", "ID" )
  )
  EDGE TABLES (
    "BANK_TRANSFERS" KEY ( "TXN_ID" )
      SOURCE KEY ( "SRC_ACCT_ID" ) REFERENCES "BANK_ACCOUNTS"( "ID" )
      DESTINATION KEY ( "DST_ACCT_ID" ) REFERENCES "BANK_ACCOUNTS"( "ID" )
      PROPERTIES ( "SRC_ACCT_ID", "DST_ACCT_ID", "AMOUNT" )
  )
  OPTIONS( TRUSTED MODE, DISALLOW MIXED PROPERTY TYPES );

CREATE PROPERTY GRAPH ogb_social_graph
  VERTEX TABLES (
    "OGB_COMMENTS" AS "COMMENTS"
      KEY ( "ID" )
      PROPERTIES ( "COMMENT_TEXT", "ID" ),
    "OGB_POSTS" AS "POSTS"
      KEY ( "ID" )
      PROPERTIES ( "CONTENT", "ID", "POSTED_DATE" ),
    "OGB_USERS" AS "USERS"
      KEY ( "ID" )
      PROPERTIES ( "CPF", "DOB", "EMAIL", "FIRST", "LAST", "ID", "SIGN_UP_DATE" )
  )
  EDGE TABLES (
    "OGB_REPLIES" AS "REPLIES" KEY ( "ID" )
      SOURCE KEY ( "COMMENT_ID" ) REFERENCES "COMMENTS"( "ID" )
      DESTINATION KEY ( "REPLY_TO" ) REFERENCES "COMMENTS"( "ID" )
      PROPERTIES ( "COMMENT_ID", "ID", "REPLY_TO", "REPLY_DATE" ),
    "OGB_FOLLOWS" AS "FOLLOWS" KEY ( "ID" )
      SOURCE KEY ( "FOLLOWER_ID" ) REFERENCES "USERS"( "ID" )
      DESTINATION KEY ( "FOLLOWED_ID" ) REFERENCES "USERS"( "ID" )
      PROPERTIES ( "FOLLOWED_ID", "FOLLOWER_ID", "ID", "FOLLOWED_DATE" ),
    "OGB_CREATES" AS "CREATES" KEY ( "ID" )
      SOURCE KEY ( "POSTER_ID" ) REFERENCES "USERS"( "ID" )
      DESTINATION KEY ( "POST_ID" ) REFERENCES "POSTS"( "ID" )
      PROPERTIES ( "ID", "POSTER_ID", "POST_ID" ),
    "OGB_VIEWS" AS "VIEWS" KEY ( "ID" )
      SOURCE KEY ( "VIEWER_ID" ) REFERENCES "USERS"( "ID" )
      DESTINATION KEY ( "POST_ID" ) REFERENCES "POSTS"( "ID" )
      PROPERTIES ( "ID", "POST_ID", "VIEWER_ID", "VIEW_DATE" ),
    "OGB_LIKES" AS "LIKES" KEY ( "ID" )
      SOURCE KEY ( "LIKER_ID" ) REFERENCES "USERS"( "ID" )
      DESTINATION KEY ( "POST_ID" ) REFERENCES "POSTS"( "ID" )
      PROPERTIES ( "ID", "POST_ID", "LIKER_ID", "LIKE_DATE" ),
    "OGB_USER_MADE_COMMENT" AS "USER_MADE_COMMENT" KEY ( "ID" )
      SOURCE KEY ( "USER_ID" ) REFERENCES "USERS"( "ID" )
      DESTINATION KEY ( "COMMENT_ID" ) REFERENCES "COMMENTS"( "ID" )
      PROPERTIES ( "COMMENT_ID", "ID", "USER_ID", "COMMENT_DATE" ),
    "OGB_COMMENTED_ON" AS "COMMENTED_ON" KEY ( "ID" )
      SOURCE KEY ( "COMMENT_ID" ) REFERENCES "COMMENTS"( "ID" )
      DESTINATION KEY ( "POST_ID" ) REFERENCES "POSTS"( "ID" )
      PROPERTIES ( "COMMENT_ID", "ID", "POST_ID" )
  )
  OPTIONS( TRUSTED MODE, DISALLOW MIXED PROPERTY TYPES );

insert into bank_accounts (id, name, cpf, email, balance)
values (1, 'Ana Demo', 90000000001, 'ana@example.test', 100);
insert into ogb_users (id, first, last, email, sign_up_date, cpf)
values (1, 'Ana', 'Demo', 'ana@example.test', timestamp '2026-01-01 10:00:00', 90000000001);
insert into ogb_posts (id, content, posted_date)
values (101, 'Publicacao de exemplo de Ana', timestamp '2026-01-03 10:00:00');
insert into ogb_creates (id, poster_id, post_id) values (1, 1, 101);

insert into bank_accounts (id, name, cpf, email, balance)
values (2, 'Bruno Demo', 90000000002, 'bruno@example.test', 200);
insert into ogb_users (id, first, last, email, sign_up_date, cpf)
values (2, 'Bruno', 'Demo', 'bruno@example.test', timestamp '2026-01-01 10:00:00', 90000000002);
insert into ogb_posts (id, content, posted_date)
values (102, 'Publicacao de exemplo de Bruno', timestamp '2026-01-03 10:00:00');
insert into ogb_creates (id, poster_id, post_id) values (2, 2, 102);

insert into bank_accounts (id, name, cpf, email, balance)
values (3, 'Clara Demo', 90000000003, 'clara@example.test', 300);
insert into ogb_users (id, first, last, email, sign_up_date, cpf)
values (3, 'Clara', 'Demo', 'clara@example.test', timestamp '2026-01-01 10:00:00', 90000000003);
insert into ogb_posts (id, content, posted_date)
values (103, 'Publicacao de exemplo de Clara', timestamp '2026-01-03 10:00:00');
insert into ogb_creates (id, poster_id, post_id) values (3, 3, 103);

insert into bank_accounts (id, name, cpf, email, balance)
values (4, 'Diego Demo', 90000000004, 'diego@example.test', 400);
insert into ogb_users (id, first, last, email, sign_up_date, cpf)
values (4, 'Diego', 'Demo', 'diego@example.test', timestamp '2026-01-01 10:00:00', 90000000004);
insert into ogb_posts (id, content, posted_date)
values (104, 'Publicacao de exemplo de Diego', timestamp '2026-01-03 10:00:00');
insert into ogb_creates (id, poster_id, post_id) values (4, 4, 104);

insert into bank_transfers (txn_id, src_acct_id, dst_acct_id, description, amount, txn_date)
values (1, 2, 1, 'Transferencia de teste', 480, date '2026-01-04');
insert into ogb_follows (id, follower_id, followed_id, followed_date)
values (1, 1, 2, timestamp '2026-01-04 12:00:00');

insert into bank_transfers (txn_id, src_acct_id, dst_acct_id, description, amount, txn_date)
values (2, 1, 3, 'Transferencia de teste', 320, date '2026-01-04');
insert into ogb_follows (id, follower_id, followed_id, followed_date)
values (2, 3, 1, timestamp '2026-01-04 12:00:00');

insert into bank_transfers (txn_id, src_acct_id, dst_acct_id, description, amount, txn_date)
values (3, 1, 4, 'Transferencia de teste', 150, date '2026-01-04');
insert into ogb_follows (id, follower_id, followed_id, followed_date)
values (3, 4, 1, timestamp '2026-01-04 12:00:00');

insert into bank_transfers (txn_id, src_acct_id, dst_acct_id, description, amount, txn_date)
values (4, 3, 2, 'Transferencia de teste', 85, date '2026-01-04');
insert into ogb_follows (id, follower_id, followed_id, followed_date)
values (4, 2, 3, timestamp '2026-01-04 12:00:00');

-- Engagement on the demonstration post by Ana.
insert into ogb_views (id, viewer_id, post_id, view_date) values (11, 2, 101, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (12, 3, 101, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (13, 4, 101, timestamp '2026-01-05 10:00:00');
insert into ogb_likes (id, liker_id, post_id, like_date) values (1, 2, 101, timestamp '2026-01-05 11:00:00');
insert into ogb_comments (id, comment_text) values (1, 'Comentario ficticio de teste');
insert into ogb_user_made_comment (id, user_id, comment_id, comment_date) values (1, 3, 1, timestamp '2026-01-05 12:00:00');
insert into ogb_commented_on (id, comment_id, post_id) values (1, 1, 101);

-- Engagement on the demonstration post by Bruno.
insert into ogb_views (id, viewer_id, post_id, view_date) values (21, 1, 102, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (22, 3, 102, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (23, 4, 102, timestamp '2026-01-05 10:00:00');
insert into ogb_likes (id, liker_id, post_id, like_date) values (2, 1, 102, timestamp '2026-01-05 11:00:00');
insert into ogb_comments (id, comment_text) values (2, 'Comentario ficticio de teste');
insert into ogb_user_made_comment (id, user_id, comment_id, comment_date) values (2, 3, 2, timestamp '2026-01-05 12:00:00');
insert into ogb_commented_on (id, comment_id, post_id) values (2, 2, 102);

-- Engagement on the demonstration post by Clara.
insert into ogb_views (id, viewer_id, post_id, view_date) values (31, 1, 103, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (32, 2, 103, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (33, 4, 103, timestamp '2026-01-05 10:00:00');
insert into ogb_likes (id, liker_id, post_id, like_date) values (3, 1, 103, timestamp '2026-01-05 11:00:00');
insert into ogb_comments (id, comment_text) values (3, 'Comentario ficticio de teste');
insert into ogb_user_made_comment (id, user_id, comment_id, comment_date) values (3, 2, 3, timestamp '2026-01-05 12:00:00');
insert into ogb_commented_on (id, comment_id, post_id) values (3, 3, 103);

-- Engagement on the demonstration post by Diego.
insert into ogb_views (id, viewer_id, post_id, view_date) values (41, 1, 104, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (42, 2, 104, timestamp '2026-01-05 10:00:00');
insert into ogb_views (id, viewer_id, post_id, view_date) values (43, 3, 104, timestamp '2026-01-05 10:00:00');
insert into ogb_likes (id, liker_id, post_id, like_date) values (4, 1, 104, timestamp '2026-01-05 11:00:00');
insert into ogb_comments (id, comment_text) values (4, 'Comentario ficticio de teste');
insert into ogb_user_made_comment (id, user_id, comment_id, comment_date) values (4, 2, 4, timestamp '2026-01-05 12:00:00');
insert into ogb_commented_on (id, comment_id, post_id) values (4, 4, 104);

commit;
