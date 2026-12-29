INSERT INTO songs VALUES ('click','네 박자 클릭 연습','Cue 연습실','v1') ON CONFLICT DO NOTHING;
INSERT INTO tracks VALUES ('click','v1','click-v1.wav',8000) ON CONFLICT DO NOTHING;
INSERT INTO lessons VALUES
('breath','네 박 허밍','vocal','입문',3,'편안한 음높이로 네 박 동안 호흡을 유지해요.',ARRAY['두 마디의 클릭을 들어요.','숨을 고르고 네 박 동안 허밍해요.','끝음을 들으며 세 번 반복해요.']) ON CONFLICT DO NOTHING;
