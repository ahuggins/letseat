<?php

it('redirects the homepage to recipes', function () {
    $response = $this->get('/');

    $response->assertRedirect('/recipes');
});
