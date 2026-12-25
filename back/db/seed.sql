INSERT INTO songs VALUES ('click','네 박자 클릭 연습','Cue 연습실','v1') ON CONFLICT DO NOTHING;
INSERT INTO tracks VALUES ('click','v1','click-v1.wav',8000) ON CONFLICT DO NOTHING;
INSERT INTO lessons VALUES
('breath','네 박 허밍','vocal','입문',3,'편안한 음높이로 네 박 동안 호흡을 유지해요.',ARRAY['두 마디의 클릭을 들어요.','숨을 고르고 네 박 동안 허밍해요.','끝음을 들으며 세 번 반복해요.']),
('pulse','한 음으로 박 맞추기','instrument','입문',4,'짧은 음으로 일정한 박을 연습해요.',ARRAY['악기에서 편한 음을 골라요.','클릭마다 한 번씩 연주해요.','녹음을 듣고 첫 박과 끝 박을 비교해요.']) ON CONFLICT DO NOTHING;
