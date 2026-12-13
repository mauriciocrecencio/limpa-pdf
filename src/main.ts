import { mount } from 'svelte'
import '@fontsource-variable/figtree/wght.css'
import './app.css'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
