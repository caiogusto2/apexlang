-- Dados ficticios para testar a instalacao publica.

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
