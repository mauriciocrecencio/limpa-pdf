import { mount } from 'svelte'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import './app.css'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
