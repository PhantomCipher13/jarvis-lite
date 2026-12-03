CREATE TABLE review_obstacles(owner TEXT NOT NULL,day TEXT NOT NULL,note TEXT NOT NULL CHECK(length(note) BETWEEN 1 AND 200),PRIMARY KEY(owner,day));
